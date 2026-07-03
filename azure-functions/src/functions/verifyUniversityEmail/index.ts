/**
 * Verify University Email Code
 * Verify 6-digit code sent to university email and auto-login user
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import * as jwt from 'jsonwebtoken';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, ValidationError, UnauthorizedError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { initializeSentry, captureMessage } from '@shared/monitoring';
import { withRetry } from '@shared/retry';
import { withDatabaseTimeout } from '@shared/timeout';
import { v4 as uuidv4 } from 'uuid';

interface VerifyUniversityEmailRequest {
  email: string;
  code: string;
}

interface VerifyUniversityEmailResponse {
  success: boolean;
  data?: {
    userId: string;
    email: string;
    firstName: string;
    lastName: string;
    token: string;
    expiresIn: number;
  };
  error?: string;
}

/**
 * POST /api/verify-university-email
 * Verify university email code and log user in
 */
async function verifyUniversityEmailHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'verifyUniversityEmail - Request started');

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

    const body = (await request.json()) as VerifyUniversityEmailRequest;
    const { email, code } = body;

    // Validate input
    if (!email || !code) {
      throw new ValidationError('email and code are required');
    }

    if (!/^\d{6}$/.test(code)) {
      throw new ValidationError('Invalid verification code format');
    }

    // Check verification code
    const verification = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          `SELECT id, userId, codeExpiry, isVerified FROM UniversityEmailVerifications 
           WHERE email = @email AND code = @code ORDER BY createdAt DESC LIMIT 1`,
          { email, code }
        ),
      'Check verification code'
    ) as { id: string; userId: string; codeExpiry: string; isVerified: number } | undefined;

    if (!verification) {
      throw new UnauthorizedError('Invalid verification code');
    }

    // Check if code is expired
    if (new Date(verification.codeExpiry) < new Date()) {
      throw new UnauthorizedError('Verification code has expired');
    }

    if (verification.isVerified) {
      throw new ValidationError('This code has already been used');
    }

    // Mark verification as used
    await withRetry(
      async () =>
        executeDb('UPDATE UniversityEmailVerifications SET isVerified = 1 WHERE id = @id', {
          id: verification.id
        }),
      { maxAttempts: 3 }
    );

    // Get user details
    const user = await withDatabaseTimeout(
      async () =>
        queryOneDb('SELECT id, email, firstName, lastName FROM Users WHERE id = @userId', {
          userId: verification.userId
        }),
      'Get user details'
    ) as { id: string; email: string; firstName: string; lastName: string } | undefined;

    if (!user) {
      throw new ValidationError('User not found');
    }

    // Mark email as verified in Users table
    await withRetry(
      async () =>
        executeDb('UPDATE Users SET emailVerified = 1, updatedAt = @updatedAt WHERE id = @userId', {
          userId: verification.userId,
          updatedAt: new Date().toISOString()
        }),
      { maxAttempts: 3 }
    );

    // Generate JWT token
    const jwtSecret = envConfig.get('jwtSecret');
    if (!jwtSecret) {
      throw new Error('JWT_SECRET not configured');
    }

    const expiresIn = 24 * 60 * 60; // 24 hours
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        type: 'access'
      },
      jwtSecret,
      { expiresIn }
    );

    Logger.info(context, `University email verified for ${email}`);
    captureMessage(`University email verified: ${email}`, 'info');

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          userId: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          token,
          expiresIn
        }
      } as VerifyUniversityEmailResponse
    };
  } catch (error) {
    Logger.error(context, 'verifyUniversityEmail failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('verifyUniversityEmail', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'verify-university-email',
  handler: verifyUniversityEmailHandler
});
