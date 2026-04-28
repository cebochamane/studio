/**
 * Email verification endpoints
 * Send verification email on signup and verify email tokens
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, ValidationError, UnauthorizedError } from '@shared/errors';
import { initializeSentry, captureMessage } from '@shared/monitoring';
import { sendVerificationEmail, generateSecureToken } from '@shared/email';
import { withRetry } from '@shared/retry';
import { withDatabaseTimeout } from '@shared/timeout';
import { v4 as uuidv4 } from 'uuid';

interface SendVerificationRequest {
  userId: string;
  email: string;
}

interface VerifyEmailRequest {
  token: string;
  userId: string;
}

/**
 * POST /api/send-verification
 * Send verification email to user (called after signup)
 */
async function sendVerificationHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'sendVerification - Request started');

  initializeSentry();

  try {
    const body = (await request.json()) as SendVerificationRequest;
    const { userId, email } = body;

    if (!userId || !email) {
      throw new ValidationError('userId and email are required');
    }

    // Check if email already verified
    const user = await withDatabaseTimeout(
      async () => queryOneDb('SELECT emailVerified FROM Users WHERE id = @userId', { userId }),
      'Check user email status'
    ) as { emailVerified: number } | undefined;

    if (!user) {
      throw new ValidationError('User not found');
    }

    if (user.emailVerified) {
      return {
        status: 200,
        jsonBody: { success: true, message: 'Email is already verified' }
      };
    }

    // Generate verification token (good for 24 hours)
    const verificationToken = generateSecureToken();
    const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    // Store verification token
    await withRetry(
      async () =>
        executeDb(
          `INSERT INTO EmailVerifications (id, userId, token, tokenExpiry, isVerified, createdAt)
           VALUES (@id, @userId, @token, @tokenExpiry, 0, @createdAt)`,
          {
            id: uuidv4(),
            userId,
            token: verificationToken,
            tokenExpiry,
            createdAt: new Date().toISOString()
          }
        ),
      { maxAttempts: 3 }
    );

    // Send verification email
    await sendVerificationEmail(email, userId, verificationToken, context);

    Logger.info(context, `Verification email sent to ${email}`);
    captureMessage(`Email verification sent to ${email}`, 'info');

    return {
      status: 200,
      jsonBody: { success: true, message: 'Verification email has been sent' }
    };
  } catch (error) {
    Logger.error(context, 'sendVerification failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

/**
 * POST /api/verify-email
 * Verify email using token
 */
async function verifyEmailHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'verifyEmail - Request started');

  initializeSentry();

  try {
    const body = (await request.json()) as VerifyEmailRequest;
    const { token, userId } = body;

    if (!token || !userId) {
      throw new ValidationError('Token and userId are required');
    }

    // Verify token exists and is valid
    const verification = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          `SELECT isVerified, tokenExpiry FROM EmailVerifications 
           WHERE token = @token AND userId = @userId AND isVerified = 0`,
          { token, userId }
        ),
      'Verify email token'
    ) as { isVerified: number; tokenExpiry: string } | undefined;

    if (!verification) {
      throw new UnauthorizedError('Invalid or expired verification token');
    }

    // Check token expiry
    if (new Date() > new Date(verification.tokenExpiry)) {
      throw new UnauthorizedError('Verification token has expired');
    }

    // Mark as verified
    await withRetry(
      async () =>
        executeDb(
          `UPDATE EmailVerifications SET isVerified = 1, verifiedAt = @verifiedAt 
           WHERE token = @token`,
          {
            token,
            verifiedAt: new Date().toISOString()
          }
        ),
      { maxAttempts: 3 }
    );

    // Update user table
    await withRetry(
      async () =>
        executeDb(
          `UPDATE Users SET emailVerified = 1, updatedAt = @updatedAt 
           WHERE id = @userId`,
          {
            userId,
            updatedAt: new Date().toISOString()
          }
        ),
      { maxAttempts: 3 }
    );

    Logger.info(context, `Email verified for user ${userId}`);
    captureMessage(`User ${userId} verified email`, 'info');

    return {
      status: 200,
      jsonBody: { success: true, message: 'Email verified successfully. You can now login.' }
    };
  } catch (error) {
    Logger.error(context, 'verifyEmail failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('sendVerification', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: sendVerificationHandler,
  route: 'send-verification'
});

app.http('verifyEmail', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: verifyEmailHandler,
  route: 'verify-email'
});
