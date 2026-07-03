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
const speakeasy = __importStar(require("speakeasy"));
const qrcode = __importStar(require("qrcode"));
const errors_1 = require("@shared/errors");
const env_1 = require("@shared/env");
const monitoring_1 = require("@shared/monitoring");
const auth_1 = require("@shared/auth");
const fieldEncryption_1 = require("@shared/fieldEncryption");
/**
 * enable2fa - POST /api/2fa/enable
 * Generate TOTP secret and QR code for user to scan with authenticator app
 * Requires authentication
 */
async function enable2FAHandler(request, context) {
    errors_1.Logger.info(context, '2fa/enable - Request started');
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
        // Generate TOTP secret
        const secret = speakeasy.generateSecret({
            name: `Uhambo (${auth.email})`,
            issuer: 'Uhambo',
            length: 32 // Longer key for better security
        });
        if (!secret.otpauth_url) {
            throw new Error('Failed to generate OTP auth URL');
        }
        // Generate QR code
        let qrCode;
        try {
            qrCode = await qrcode.toDataURL(secret.otpauth_url);
        }
        catch (error) {
            errors_1.Logger.error(context, 'QR code generation failed', error);
            throw error;
        }
        errors_1.Logger.info(context, `Generated TOTP secret for user ${userId}`);
        // Warn if field encryption is not configured
        if (!(0, fieldEncryption_1.isFieldEncryptionConfigured)()) {
            errors_1.Logger.warn(context, 'FIELD_ENCRYPTION_KEY not set - 2FA secret will be stored unencrypted. Configure for production.');
        }
        const response = {
            success: true,
            data: {
                secret: secret.base32,
                qrCode,
                manualEntryKey: secret.base32
            }
        };
        return {
            status: 200,
            jsonBody: response
        };
    }
    catch (error) {
        errors_1.Logger.error(context, '2fa/enable failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return {
            status: statusCode,
            jsonBody: body
        };
    }
}
functions_1.app.http('enable2fa', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: '2fa/enable',
    handler: enable2FAHandler
});
//# sourceMappingURL=index.js.map