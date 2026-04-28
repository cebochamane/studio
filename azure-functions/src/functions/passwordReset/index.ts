/**
 * Password reset endpoints
 * Forgot password request and reset password confirmation
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, ValidationError, NotFoundError, UnauthorizedError } from '@shared/errors';
import { initializeSentry, captureMessage, addBreadcrumb } from '@shared/monitoring';
import { sendPasswordResetEmail, generateSecureToken } from '@shared/email';
import { withRetry } from '@shared/retry';
import { withDatabaseTimeout } from '@shared/timeout';
import { v4 as uuidv4 } from 'uuid';
import * as bcrypt from 'bcryptjs';

interface ForgotPasswordRequest {
  email: string;
}

interface ResetPasswordRequest {
  token: string;
  newPassword: string;
  userId: string;
}

/**
 * POST /api/forgot-password
 * Request password reset - sends email with reset link
 */
async function forgotPasswordHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'forgotPassword - Request started');

  initializeSentry();

  try {
    const body = (await request.json()) as ForgotPasswordRequest;
    const { email } = body;

    if (!email) {
      throw new ValidationError('Email is required');
    }

    addBreadcrumb(`Password reset requested for ${email}`, {}, 'auth');

    // Find user by email
    const user = await withDatabaseTimeout(
      async () => queryOneDb('SELECT id, email FROM Users WHERE email = @email', { email }),
      'Find user by email'
    ) as { id: string; email: string } | undefined;

    if (!user) {
      // Don't reveal whether email exists (security best practice)
      // Still return success to prevent email enumeration
      return {
        status: 200,
        jsonBody: {
          success: true,
          message: 'If the email exists, a reset link will be sent'
        }
      };
    }

    // Generate reset token (good for 1 hour)
    const resetToken = generateSecureToken();
    const tokenExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour

    // Store reset token
    try {
      await withRetry(
        async () =>
          executeDb(
            `INSERT INTO PasswordResets (id, userId, token, tokenExpiry, isUsed, createdAt)
             VALUES (@id, @userId, @token, @tokenExpiry, 0, @createdAt)`,
            {
              id: uuidv4(),
              userId: user.id,
              token: resetToken,
              tokenExpiry,
              createdAt: new Date().toISOString()
            }
          ),
        { maxAttempts: 3 }
      );
    } catch (error) {
      Logger.error(context, 'Failed to store reset token', error);
      // Don't expose token storage error to user
    }

    // Send reset email
    await sendPasswordResetEmail(user.email, user.id, resetToken, context);

    Logger.info(context, `Password reset email sent to ${user.email}`);
    captureMessage(`Password reset requested for ${user.email}`, 'info');

    return {
      status: 200,
      jsonBody: {
        success: true,
        message: 'If the email exists, a reset link will be sent'
      }
    };
  } catch (error) {
    Logger.error(context, 'forgotPassword failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

/**
 * POST /api/reset-password
 * Reset password using token
 */
async function resetPasswordHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'resetPassword - Request started');

  initializeSentry();

  try {
    const body = (await request.json()) as ResetPasswordRequest;
    const { token, newPassword, userId } = body;

    if (!token || !newPassword || !userId) {
      throw new ValidationError('Token, new password, and userId are required');
    }

    // Validate password strength
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      throw new ValidationError(
        'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number'
      );
    }

    addBreadcrumb(`Password reset attempt for user ${userId}`, {}, 'auth');

    // Verify reset token
    const resetRecord = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          `SELECT userId, isUsed, tokenExpiry FROM PasswordResets 
           WHERE token = @token AND userId = @userId AND isUsed = 0`,
          { token, userId }
        ),
      'Verify reset token'
    ) as { userId: string; isUsed: number; tokenExpiry: string } | undefined;

    if (!resetRecord) {
      throw new UnauthorizedError('Invalid or expired reset token');
    }

    // Check token expiry
    if (new Date() > new Date(resetRecord.tokenExpiry)) {
      throw new UnauthorizedError('Reset token has expired');
    }

    // Hash new password
    const passwordHash = await bcrypt.hash(newPassword, 10);

    // Update user password
    await withRetry(
      async () =>
        executeDb(
          `UPDATE Users SET passwordHash = @passwordHash, updatedAt = @updatedAt 
           WHERE id = @userId`,
          {
            userId,
            passwordHash,
            updatedAt: new Date().toISOString()
          }
        ),
      { maxAttempts: 3 }
    );

    // Mark token as used
    await withRetry(
      async () =>
        executeDb(
          `UPDATE PasswordResets SET isUsed = 1, usedAt = @usedAt 
           WHERE token = @token`,
          {
            token,
            usedAt: new Date().toISOString()
          }
        ),
      { maxAttempts: 3 }
    );

    Logger.info(context, `Password reset successful for user ${userId}`);
    captureMessage(`Password reset completed for user ${userId}`, 'info');

    return {
      status: 200,
      jsonBody: {
        success: true,
        message: 'Password has been reset. You can now log in with your new password.'
      }
    };
  } catch (error) {
    Logger.error(context, 'resetPassword failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('forgotPassword', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: forgotPasswordHandler,
  route: 'forgot-password'
});

app.http('resetPassword', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: resetPasswordHandler,
  route: 'reset-password'
});
