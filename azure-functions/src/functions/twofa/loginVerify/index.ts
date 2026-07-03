import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import * as jwt from 'jsonwebtoken';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, UnauthorizedError, ValidationError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { decryptTwoFAValue, encryptTwoFAValue, verifyTotpCode } from '@shared/twofa';
import { issueTokenPair } from '@shared/tokenManager';

interface VerifyLoginRequest {
  tempToken: string;
  code: string;
}

interface TwoFARow {
  userId: string;
  secret: string;
  backupCodes: string | null;
  enabled: boolean;
}

interface UserRecord {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

async function twoFALoginVerifyHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, '2fa/login/verify - Request started');

  try {
    const body = (await request.json()) as VerifyLoginRequest;
    const { tempToken, code } = body;

    if (!tempToken || !code) {
      throw new ValidationError('Missing required fields: tempToken, code');
    }

    let preAuthPayload: { userId: string; email: string; purpose: string };
    try {
      preAuthPayload = jwt.verify(tempToken, envConfig.get('jwtSecret')) as {
        userId: string;
        email: string;
        purpose: string;
      };
    } catch {
      throw new UnauthorizedError('Invalid or expired 2FA token');
    }

    if (preAuthPayload.purpose !== '2fa-login') {
      throw new UnauthorizedError('Invalid 2FA token purpose');
    }

    const twoFA = await queryOneDb<TwoFARow>(
      `SELECT userId, secret, backupCodes, enabled
       FROM TwoFASettings
       WHERE userId = @userId AND enabled = 1`,
      { userId: preAuthPayload.userId }
    );

    if (!twoFA || !twoFA.secret) {
      throw new UnauthorizedError('2FA is not configured for this account');
    }

    const secret = decryptTwoFAValue(twoFA.secret);
    let verified = verifyTotpCode(secret, code);

    if (!verified && twoFA.backupCodes) {
      const decryptedCodes = decryptTwoFAValue(twoFA.backupCodes);
      const backupCodes = JSON.parse(decryptedCodes) as string[];
      const idx = backupCodes.findIndex(bc => bc.toUpperCase() === code.toUpperCase());

      if (idx >= 0) {
        verified = true;
        backupCodes.splice(idx, 1);
        await executeDb(
          `UPDATE TwoFASettings
           SET backupCodes = @backupCodes,
               updatedAt = GETUTCDATE(),
               lastVerified = GETUTCDATE()
           WHERE userId = @userId`,
          {
            userId: preAuthPayload.userId,
            backupCodes: encryptTwoFAValue(JSON.stringify(backupCodes))
          }
        );
      }
    }

    if (!verified) {
      throw new UnauthorizedError('Invalid authenticator code');
    }

    if (verified) {
      await executeDb(
        `UPDATE TwoFASettings
         SET lastVerified = GETUTCDATE(),
             updatedAt = GETUTCDATE()
         WHERE userId = @userId`,
        { userId: preAuthPayload.userId }
      );
    }

    const user = await queryOneDb<UserRecord>(
      'SELECT id, email, firstName, lastName FROM Users WHERE id = @id AND isActive = 1',
      { id: preAuthPayload.userId }
    );

    if (!user) {
      throw new UnauthorizedError('User not found');
    }

    const deviceInfo = request.headers.get('user-agent') || undefined;
    const { accessToken, refreshToken, expiresIn } = await issueTokenPair(user.id, user.email, deviceInfo);

    return {
      status: 200,
      jsonBody: {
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
      }
    };
  } catch (error) {
    Logger.error(context, '2fa/login/verify failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('twoFALoginVerify', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: '2fa/login/verify',
  handler: twoFALoginVerifyHandler
});
