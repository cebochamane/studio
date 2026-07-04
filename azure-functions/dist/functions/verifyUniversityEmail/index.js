"use strict";
/**
 * Verify University Email Code
 * Verify 6-digit code sent to university email and auto-login user
 */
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
const monitoring_1 = require("@shared/monitoring");
const retry_1 = require("@shared/retry");
const timeout_1 = require("@shared/timeout");
/**
 * POST /api/verify-university-email
 * Verify university email code and log user in
 */
async function verifyUniversityEmailHandler(request, context) {
    errors_1.Logger.info(context, 'verifyUniversityEmail - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        // Validate environment
        const envCheck = env_1.envConfig.validate();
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
        const body = (await request.json());
        const { email, code } = body;
        // Validate input
        if (!email || !code) {
            throw new errors_1.ValidationError('email and code are required');
        }
        if (!/^\d{6}$/.test(code)) {
            throw new errors_1.ValidationError('Invalid verification code format');
        }
        // Check verification code
        const verification = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)(`SELECT TOP 1 id, userId, codeExpiry, isVerified FROM UniversityEmailVerifications
           WHERE email = @email AND code = @code ORDER BY createdAt DESC`, { email, code }), 'Check verification code');
        if (!verification) {
            throw new errors_1.UnauthorizedError('Invalid verification code');
        }
        // Check if code is expired
        if (new Date(verification.codeExpiry) < new Date()) {
            throw new errors_1.UnauthorizedError('Verification code has expired');
        }
        if (verification.isVerified) {
            throw new errors_1.ValidationError('This code has already been used');
        }
        // Mark verification as used
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)('UPDATE UniversityEmailVerifications SET isVerified = 1 WHERE id = @id', {
            id: verification.id
        }), { maxAttempts: 3 });
        // Get user details
        const user = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)('SELECT id, email, firstName, lastName FROM Users WHERE id = @userId', {
            userId: verification.userId
        }), 'Get user details');
        if (!user) {
            throw new errors_1.ValidationError('User not found');
        }
        // Mark email as verified in Users table
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)('UPDATE Users SET emailVerified = 1, updatedAt = @updatedAt WHERE id = @userId', {
            userId: verification.userId,
            updatedAt: new Date().toISOString()
        }), { maxAttempts: 3 });
        // Generate JWT token
        const jwtSecret = env_1.envConfig.get('jwtSecret');
        if (!jwtSecret) {
            throw new Error('JWT_SECRET not configured');
        }
        const expiresIn = 24 * 60 * 60; // 24 hours
        const token = jwt.sign({
            userId: user.id,
            email: user.email,
            type: 'access'
        }, jwtSecret, { expiresIn });
        errors_1.Logger.info(context, `University email verified for ${email}`);
        (0, monitoring_1.captureMessage)(`University email verified: ${email}`, 'info');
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
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'verifyUniversityEmail failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('verifyUniversityEmail', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: 'verify-university-email',
    handler: verifyUniversityEmailHandler
});
//# sourceMappingURL=index.js.map