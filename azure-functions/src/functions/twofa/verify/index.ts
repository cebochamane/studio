import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { initializeSentry, addBreadcrumb } from '@shared/monitoring';
import { authenticateRequest } from '@shared/auth';
import { encryptTwoFAValue, generateBackupCodes, verifyTotpCode } from '@shared/twofa';

interface Verify2FARequest {
  secret: string;
  code: string;
}

interface Verify2FAResponse {
  success: boolean;
  data?: {
    backupCodes: string[];
  };
  error?: string;
}

/**
 * verify2fa - POST /api/2fa/verify
 * Verify TOTP code and enable 2FA for user
 * Requires authentication
 */
async function verify2FAHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, '2fa/verify - Request started');

  initializeSentry();

  try {
    // Validate environment
    const envCheck = envConfig.validate();
    if (!envCheck.valid) {
      return {
        status: 503,
        jsonBody: {
          success: false,
          error: 'Service configuration incomplete'
        }
      };
    }

    const auth = authenticateRequest(request);
    const userId = auth.userId;

    // Parse request body
    const body = (await request.json()) as Verify2FARequest;
    const { secret, code } = body;

    // Validate required fields
    if (!secret || !code) {
      throw new ValidationError('Missing required fields: secret, code');
    }

    // Verify the TOTP code
    const isValid = verifyTotpCode(secret, code);

    if (!isValid) {
      throw new ValidationError('Invalid authenticator code');
    }

    // Generate backup codes (8 codes, 8 characters each)
    const backupCodes = generateBackupCodes(8);
    const encryptedSecret = encryptTwoFAValue(secret);
    const encryptedBackupCodes = encryptTwoFAValue(JSON.stringify(backupCodes));

    // Check if 2FA settings exist
    let existing2FA;
    try {
      existing2FA = await queryOneDb<any>(
        'SELECT id FROM TwoFASettings WHERE userId = @userId',
        { userId }
      );
    } catch (error) {
      // It's okay if this errors - user might not have 2FA yet
    }

    // Insert or update 2FA settings
    if (existing2FA) {
      try {
        await executeDb(
          `UPDATE TwoFASettings 
           SET enabled = 1, secret = @secret, backupCodes = @backupCodes, 
               lastVerified = GETUTCDATE(), updatedAt = GETUTCDATE()
           WHERE userId = @userId`,
          {
            userId,
            secret: encryptedSecret,
            backupCodes: encryptedBackupCodes
          }
        );
      } catch (error) {
        Logger.error(context, 'Failed to update 2FA settings', error);
        throw error;
      }
    } else {
      try {
        await executeDb(
          `INSERT INTO TwoFASettings (userId, enabled, secret, backupCodes, lastVerified)
           VALUES (@userId, 1, @secret, @backupCodes, GETUTCDATE())`,
          {
            userId,
            secret: encryptedSecret,
            backupCodes: encryptedBackupCodes
          }
        );
      } catch (error) {
        Logger.error(context, 'Failed to create 2FA settings', error);
        throw error;
      }
    }

    addBreadcrumb(`2FA enabled for user ${userId}`, {}, 'auth');

    Logger.info(context, `2FA enabled for user ${userId}`);

    const response: Verify2FAResponse = {
      success: true,
      data: {
        backupCodes
      }
    };

    return {
      status: 200,
      jsonBody: response
    };
  } catch (error) {
    Logger.error(context, '2fa/verify failed', error);
    const { statusCode, body } = handleError(error);
    return {
      status: statusCode,
      jsonBody: body
    };
  }
}

app.http('verify2fa', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: '2fa/verify',
  handler: verify2FAHandler
});
