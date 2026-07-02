"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const jwt = __importStar(require("jsonwebtoken"));
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const env_1 = require("@shared/env");
const twofa_1 = require("@shared/twofa");
const tokenManager_1 = require("@shared/tokenManager");
async function twoFALoginVerifyHandler(request, context) {
    errors_1.Logger.info(context, '2fa/login/verify - Request started');
    try {
        const body = (await request.json());
        const { tempToken, code } = body;
        if (!tempToken || !code) {
            throw new errors_1.ValidationError('Missing required fields: tempToken, code');
        }
        let preAuthPayload;
        try {
            preAuthPayload = jwt.verify(tempToken, env_1.envConfig.get('jwtSecret'));
        }
        catch {
            throw new errors_1.UnauthorizedError('Invalid or expired 2FA token');
        }
        if (preAuthPayload.purpose !== '2fa-login') {
            throw new errors_1.UnauthorizedError('Invalid 2FA token purpose');
        }
        const twoFA = await (0, db_1.queryOneDb)(`SELECT userId, secret, backupCodes, enabled
       FROM TwoFASettings
       WHERE userId = @userId AND enabled = 1`, { userId: preAuthPayload.userId });
        if (!twoFA || !twoFA.secret) {
            throw new errors_1.UnauthorizedError('2FA is not configured for this account');
        }
        const secret = (0, twofa_1.decryptTwoFAValue)(twoFA.secret);
        let verified = (0, twofa_1.verifyTotpCode)(secret, code);
        if (!verified && twoFA.backupCodes) {
            const decryptedCodes = (0, twofa_1.decryptTwoFAValue)(twoFA.backupCodes);
            const backupCodes = JSON.parse(decryptedCodes);
            const idx = backupCodes.findIndex(bc => bc.toUpperCase() === code.toUpperCase());
            if (idx >= 0) {
                verified = true;
                backupCodes.splice(idx, 1);
                await (0, db_1.executeDb)(`UPDATE TwoFASettings
           SET backupCodes = @backupCodes,
               updatedAt = GETUTCDATE(),
               lastVerified = GETUTCDATE()
           WHERE userId = @userId`, {
                    userId: preAuthPayload.userId,
                    backupCodes: (0, twofa_1.encryptTwoFAValue)(JSON.stringify(backupCodes))
                });
            }
        }
        if (!verified) {
            throw new errors_1.UnauthorizedError('Invalid authenticator code');
        }
        if (verified) {
            await (0, db_1.executeDb)(`UPDATE TwoFASettings
         SET lastVerified = GETUTCDATE(),
             updatedAt = GETUTCDATE()
         WHERE userId = @userId`, { userId: preAuthPayload.userId });
        }
        const user = await (0, db_1.queryOneDb)('SELECT id, email, firstName, lastName FROM Users WHERE id = @id AND isActive = 1', { id: preAuthPayload.userId });
        if (!user) {
            throw new errors_1.UnauthorizedError('User not found');
        }
        const deviceInfo = request.headers.get('user-agent') || undefined;
        const { accessToken, refreshToken, expiresIn } = await (0, tokenManager_1.issueTokenPair)(user.id, user.email, deviceInfo);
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
    }
    catch (error) {
        errors_1.Logger.error(context, '2fa/login/verify failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('twoFALoginVerify', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: '2fa/login/verify',
    handler: twoFALoginVerifyHandler
});
//# sourceMappingURL=index.js.map