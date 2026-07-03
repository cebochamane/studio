import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcryptjs';
import { queryOneDb, executeDb } from '@shared/db';
import { issueTokenPair } from '@shared/tokenManager';
import { Logger, handleError, ValidationError, ConflictError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { initializeSentry, captureMessage, addBreadcrumb, setUserContext } from '@shared/monitoring';
import { withRetry } from '@shared/retry';
import { rateLimitMiddleware } from '@shared/rateLimiter';
import { sendVerificationEmail, generateSecureToken } from '@shared/email';
import { withDatabaseTimeout } from '@shared/timeout';

interface SignupRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  studyField?: string;
  studyYear?: string;
  school?: string;
  gradeLevel?: number;
  educationLevel?: string;
  institutionName?: string;
  degreeProgramme?: string;
}

interface SignupResponse {
  success: boolean;
  data?: {
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    token: string;
    refreshToken: string;
    expiresIn: number;
  };
  error?: string;
}

/**
 * signup - POST /api/signup
 * Create new user account with email and password
 */
async function signupHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'signup - Request started');

  // Initialize Sentry (safe to call multiple times)
  initializeSentry();

  try {
    // Validate environment
    const envCheck = envConfig.validate();
    if (!envCheck.valid) {
      return {
        status: 503,
        jsonBody: {
          success: false,
          error: 'Service configuration incomplete',
          details: envCheck.missingVars
        }
      };
    }

    // Apply rate limiting
    const clientIp = request.headers.get('x-forwarded-for') || 'unknown';
    try {
      rateLimitMiddleware(undefined, clientIp, '/api/signup');
    } catch (rateLimitError) {
      const { statusCode, body } = handleError(rateLimitError);
      return { status: statusCode, jsonBody: body };
    }

    // Parse request body
    const body = (await request.json()) as SignupRequest;
    const { email, password, firstName, lastName, studyField, studyYear, school, gradeLevel, educationLevel, institutionName, degreeProgramme } = body;

    // Add breadcrumb for monitoring
    addBreadcrumb(`Signup attempt for ${email}`, {}, 'auth');

    // Validate required fields
    if (!email || !password || !firstName || !lastName) {
      throw new ValidationError('Missing required fields: email, password, firstName, lastName');
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      throw new ValidationError('Invalid email format');
    }

    // Validate password strength (minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number)
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(password)) {
      throw new ValidationError(
        'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number'
      );
    }

    // Check if user already exists (with retry for transient failures)
    let existingUser;
    try {
      existingUser = await withRetry(
        async () => queryOneDb('SELECT id FROM Users WHERE email = @email', { email }),
        {
          maxAttempts: 3,
          initialDelayMs: 50,
          shouldRetry: (error) => {
            // Don't retry on unique constraint violations
            if (error.message.includes('UNIQUE')) {
              return false;
            }
            // Retry on transient errors
            return error.message.includes('timeout') || error.message.includes('ECONNRESET');
          }
        }
      );
    } catch (error) {
      Logger.error(context, 'Failed to check existing user', error);
      throw error;
    }

    if (existingUser) {
      throw new ConflictError('User with this email already exists');
    }

    // Hash password
    const saltRounds = 10;
    let passwordHash: string;
    try {
      passwordHash = await bcrypt.hash(password, saltRounds);
    } catch (error) {
      Logger.error(context, 'Password hashing failed', error);
      throw error;
    }

    // Create new user (with retry for transient failures)
    const userId = uuidv4();
    const now = new Date().toISOString();

    try {
      await withRetry(
        async () =>
          executeDb(
            `INSERT INTO Users (id, email, passwordHash, firstName, lastName, studyField, studyYear, studyChallenge, school, gradeLevel, educationLevel, institutionName, degreeProgramme, isActive, createdAt, updatedAt)
             VALUES (@id, @email, @passwordHash, @firstName, @lastName, @studyField, @studyYear, @studyChallenge, @school, @gradeLevel, @educationLevel, @institutionName, @degreeProgramme, 1, @createdAt, @updatedAt)`,
            {
              id: userId,
              email,
              passwordHash,
              firstName,
              lastName,
              studyField: studyField || null,
              studyYear: studyYear || null,
              studyChallenge: null,
              school: school || null,
              gradeLevel: gradeLevel || null,
              educationLevel: educationLevel || null,
              institutionName: institutionName || school || null,
              degreeProgramme: degreeProgramme || null,
              createdAt: now,
              updatedAt: now
            }
          ),
        {
          maxAttempts: 3,
          initialDelayMs: 50,
          shouldRetry: (error) => {
            // Don't retry on unique constraint violations
            if (error.message.includes('UNIQUE')) {
              return false;
            }
            // Retry on transient errors
            return error.message.includes('timeout') || error.message.includes('ECONNRESET');
          }
        }
      );
    } catch (error) {
      Logger.error(context, 'Failed to create user', error);
      throw error;
    }

    Logger.info(context, `User created successfully: ${userId}`);

    // Set user context for monitoring
    setUserContext(userId, email);

    // Issue token pair (access + refresh) with JTI for blacklisting support
    let accessToken: string;
    let refreshToken: string;
    let expiresIn: number;
    try {
      const deviceInfo = request.headers.get('user-agent') || undefined;
      ({ accessToken, refreshToken, expiresIn } = await issueTokenPair(userId, email, deviceInfo));
    } catch (error) {
      Logger.error(context, 'Token generation failed', error);
      throw error;
    }

    // Log successful signup
    captureMessage(`User signed up: ${email}`, 'info');

    const duration = Date.now() - startTime;
    Logger.info(context, `signup completed in ${duration}ms`);

    const response: SignupResponse = {
      success: true,
      data: {
        userId,
        email,
        firstName,
        lastName,
        token: accessToken,
        refreshToken,
        expiresIn
      }
    };

    return {
      status: 201,
      jsonBody: response
    };
  } catch (error) {
    Logger.error(context, 'signup failed', error);
    const { statusCode, body } = handleError(error);
    return {
      status: statusCode,
      jsonBody: body
    };
  }
}

app.http('signup', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: signupHandler
});
