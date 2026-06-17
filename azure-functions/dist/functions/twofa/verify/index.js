"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const env_1 = require("@shared/env");
const monitoring_1 = require("@shared/monitoring");
const auth_1 = require("@shared/auth");
const twofa_1 = require("@shared/twofa");
/**
 * verify2fa - POST /api/2fa/verify
 * Verify TOTP code and enable 2FA for user
 * Requires authentication
 */
async function verify2FAHandler(request, context) {
    errors_1.Logger.info(context, '2fa/verify - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        // Validate environment
        const envCheck = env_1.envConfig.validate();
        if (!envCheck.valid) {
            return {
                status: 503,
                jsonBody: {
                    success: false,
                    error: 'Service configuration incomplete'
                }
            };
        }
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        // Parse request body
        const body = (await request.json());
        const { secret, code } = body;
        // Validate required fields
        if (!secret || !code) {
            throw new errors_1.ValidationError('Missing required fields: secret, code');
        }
        // Verify the TOTP code
        const isValid = (0, twofa_1.verifyTotpCode)(secret, code);
        if (!isValid) {
            throw new errors_1.ValidationError('Invalid authenticator code');
        }
        // Generate backup codes (8 codes, 8 characters each)
        const backupCodes = (0, twofa_1.generateBackupCodes)(8);
        const encryptedSecret = (0, twofa_1.encryptTwoFAValue)(secret);
        const encryptedBackupCodes = (0, twofa_1.encryptTwoFAValue)(JSON.stringify(backupCodes));
        // Check if 2FA settings exist
        let existing2FA;
        try {
            existing2FA = await (0, db_1.queryOneDb)('SELECT id FROM TwoFASettings WHERE userId = @userId', { userId });
        }
        catch (error) {
            // It's okay if this errors - user might not have 2FA yet
        }
        // Insert or update 2FA settings
        if (existing2FA) {
            try {
                await (0, db_1.executeDb)(`UPDATE TwoFASettings 
           SET enabled = 1, secret = @secret, backupCodes = @backupCodes, 
               lastVerified = GETUTCDATE(), updatedAt = GETUTCDATE()
           WHERE userId = @userId`, {
                    userId,
                    secret: encryptedSecret,
                    backupCodes: encryptedBackupCodes
                });
            }
            catch (error) {
                errors_1.Logger.error(context, 'Failed to update 2FA settings', error);
                throw error;
            }
        }
        else {
            try {
                await (0, db_1.executeDb)(`INSERT INTO TwoFASettings (userId, enabled, secret, backupCodes, lastVerified)
           VALUES (@userId, 1, @secret, @backupCodes, GETUTCDATE())`, {
                    userId,
                    secret: encryptedSecret,
                    backupCodes: encryptedBackupCodes
                });
            }
            catch (error) {
                errors_1.Logger.error(context, 'Failed to create 2FA settings', error);
                throw error;
            }
        }
        (0, monitoring_1.addBreadcrumb)(`2FA enabled for user ${userId}`, {}, 'auth');
        errors_1.Logger.info(context, `2FA enabled for user ${userId}`);
        const response = {
            success: true,
            data: {
                backupCodes
            }
        };
        return {
            status: 200,
            jsonBody: response
        };
    }
    catch (error) {
        errors_1.Logger.error(context, '2fa/verify failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return {
            status: statusCode,
            jsonBody: body
        };
    }
}
functions_1.app.http('verify2fa', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: '2fa/verify',
    handler: verify2FAHandler
});
//# sourceMappingURL=index.js.map