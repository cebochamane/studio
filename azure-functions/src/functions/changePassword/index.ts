import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import * as bcrypt from 'bcryptjs';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError, UnauthorizedError } from '@shared/errors';
import { executeDb, queryOneDb } from '@shared/db';

interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

interface ChangePasswordResponse {
  success: boolean;
  message?: string;
  error?: string;
}

interface UserPasswordRow {
  passwordHash?: string;
}

async function changePasswordHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'changePassword - Request started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method !== 'POST') {
      throw new ValidationError('Only POST method supported');
    }

    const body = (await request.json()) as ChangePasswordRequest;
    const { currentPassword, newPassword } = body;

    // Validate required fields
    if (!currentPassword || !newPassword) {
      throw new ValidationError('Missing required fields: currentPassword, newPassword');
    }

    // Validate new password strength
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
    if (!passwordRegex.test(newPassword)) {
      throw new ValidationError(
        'Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number'
      );
    }

    // Check if new password is same as current password
    if (currentPassword === newPassword) {
      throw new ValidationError('New password must be different from current password');
    }

    // Get user's current password hash
    const user = await queryOneDb<UserPasswordRow>(
      'SELECT id, passwordHash FROM Users WHERE id = @id',
      { id: userId }
    );

    if (!user || !user.passwordHash) {
      throw new UnauthorizedError('User not found or no password set');
    }

    // Verify current password
    const passwordMatch = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!passwordMatch) {
      throw new UnauthorizedError('Current password is incorrect');
    }

    // Hash new password
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    // Update password
    await executeDb(
      'UPDATE Users SET passwordHash = @passwordHash, updatedAt = @updatedAt WHERE id = @id',
      {
        id: userId,
        passwordHash: newPasswordHash,
        updatedAt: new Date().toISOString()
      }
    );

    return {
      status: 200,
      jsonBody: {
        success: true,
        message: 'Password changed successfully'
      } as ChangePasswordResponse
    };
  } catch (error) {
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('changePassword', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: changePasswordHandler,
  route: 'change-password'
});
