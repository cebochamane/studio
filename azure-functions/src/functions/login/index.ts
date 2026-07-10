import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import * as bcrypt from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { queryOneDb } from '@shared/db';
import { Logger, handleError, ValidationError, UnauthorizedError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { initializeSentry, captureMessage, addBreadcrumb, setUserContext } from '@shared/monitoring';
import { withRetry } from '@shared/retry';
import { rateLimitMiddleware } from '@shared/rateLimiter';
import { withDatabaseTimeout } from '@shared/timeout';
import { issueTokenPair } from '@shared/tokenManager';
interface LoginRequest {
  email: string;
  password: string;
}

interface LoginResponse {
  success: boolean;
  data?: {
    userId?: string;
    email: string;
    firstName?: string;
    lastName?: string;
    token?: string;
    refreshToken?: string;
    expiresIn?: number;
    requires2FA?: boolean;
    tempToken?: string;
  };
  error?: string;
}

interface UserRecord {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
}

interface TwoFARow {
  enabled: boolean;
}

/**
 * login - POST /api/login
 * Authenticate user with email and password, return JWT token
 */
async function loginHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'login - Request started');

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

    // Apply rate limiting — prefer x-ms-client-ip (set by Azure, not forgeable by clients)
    const clientIp = request.headers.get('x-ms-client-ip') || request.headers.get('x-forwarded-for') || 'unknown';
    try {
      rateLimitMiddleware(undefined, clientIp, '/api/login');
    } catch (rateLimitError) {
      const { statusCode, body } = handleError(rateLimitError);
      return { status: statusCode, jsonBody: body };
    }

    // Parse request body
    const body = (await request.json()) as LoginRequest;
    const { email, password } = body;

    // Add breadcrumb for monitoring
    addBreadcrumb(`Login attempt for ${email}`, {}, 'auth');

    // Validate required fields
    if (!email || !password) {
      throw new ValidationError('Missing required fields: email, password');
    }

    // Find user by email (with retry for transient failures)
    let user;
    try {
      user = await withRetry(
        async () =>
          queryOneDb<UserRecord>(
            'SELECT id, email, passwordHash, firstName, lastName FROM Users WHERE email = @email AND isActive = 1',
            { email }
          ),
        {
          maxAttempts: 3,
          initialDelayMs: 50,
          shouldRetry: (error) => {
            // Don't retry on logical errors
            if (error.message.includes('NOT FOUND')) {
              return false;
            }
            // Retry on transient errors
            return error.message.includes('timeout') || error.message.includes('ECONNRESET');
          }
        }
      );
    } catch (error) {
      Logger.error(context, 'Failed to query user', error);
      throw error;
    }

    if (!user) {
      // Avoid leaking whether email exists by using generic message
      throw new UnauthorizedError('Invalid email or password');
    }

    // Verify password
    let passwordMatch: boolean;
    try {
      passwordMatch = await bcrypt.compare(password, user.passwordHash);
    } catch (error) {
      Logger.error(context, 'Password verification failed', error);
      throw error;
    }

    if (!passwordMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    Logger.info(context, `User authenticated: ${user.id}`);

    // Set user context for monitoring
    setUserContext(user.id, user.email);

    // If 2FA is enabled, return a short-lived challenge token first.
    let twoFA: TwoFARow | null = null;
    try {
      twoFA = await queryOneDb<TwoFARow>(
        'SELECT enabled FROM TwoFASettings WHERE userId = @userId',
        { userId: user.id }
      );
    } catch {
      // If migration isn't applied yet, continue with normal login.
      twoFA = null;
    }

    if (twoFA?.enabled) {
      const tempToken = jwt.sign(
        {
          userId: user.id,
          email: user.email,
          purpose: '2fa-login',
          iat: Math.floor(Date.now() / 1000)
        },
        envConfig.get('jwtSecret'),
        { expiresIn: 300 }
      );

      const challengeResponse: LoginResponse = {
        success: true,
        data: {
          email: user.email,
          requires2FA: true,
          tempToken
        }
      };

      return {
        status: 200,
        jsonBody: challengeResponse
      };
    }

    // Issue token pair (access + refresh) with JTI for blacklisting support
    let accessToken: string;
    let refreshToken: string;
    let expiresIn: number;
    try {
      const deviceInfo = request.headers.get('user-agent') || undefined;
      ({ accessToken, refreshToken, expiresIn } = await issueTokenPair(user.id, user.email, deviceInfo));
    } catch (error) {
      Logger.error(context, 'Token generation failed', error);
      throw error;
    }

    // Log successful login
    captureMessage(`User logged in: ${email}`, 'info');

    const duration = Date.now() - startTime;
    Logger.info(context, `login completed in ${duration}ms`);

    const response: LoginResponse = {
      success: true,
      data: {
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        token: accessToken,
        refreshToken,
        expiresIn
      }
    };

    return {
      status: 200,
      jsonBody: response
    };
  } catch (error) {
    Logger.error(context, 'login failed', error);
    const { statusCode, body } = handleError(error);
    return {
      status: statusCode,
      jsonBody: body
    };
  }
}

app.http('login', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: loginHandler
});
