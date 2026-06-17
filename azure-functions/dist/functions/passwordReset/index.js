"use strict";
/**
 * Password reset endpoints
 * Forgot password request and reset password confirmation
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
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const monitoring_1 = require("@shared/monitoring");
const email_1 = require("@shared/email");
const retry_1 = require("@shared/retry");
const timeout_1 = require("@shared/timeout");
const uuid_1 = require("uuid");
const bcrypt = __importStar(require("bcryptjs"));
/**
 * POST /api/forgot-password
 * Request password reset - sends email with reset link
 */
async function forgotPasswordHandler(request, context) {
    errors_1.Logger.info(context, 'forgotPassword - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const body = (await request.json());
        const { email } = body;
        if (!email) {
            throw new errors_1.ValidationError('Email is required');
        }
        (0, monitoring_1.addBreadcrumb)(`Password reset requested for ${email}`, {}, 'auth');
        // Find user by email
        const user = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)('SELECT id, email FROM Users WHERE email = @email', { email }), 'Find user by email');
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
        const resetToken = (0, email_1.generateSecureToken)();
        const tokenExpiry = new Date(Date.now() + 60 * 60 * 1000).toISOString(); // 1 hour
        // Store reset token
        try {
            await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`INSERT INTO PasswordResets (id, userId, token, tokenExpiry, isUsed, createdAt)
             VALUES (@id, @userId, @token, @tokenExpiry, 0, @createdAt)`, {
                id: (0, uuid_1.v4)(),
                userId: user.id,
                token: resetToken,
                tokenExpiry,
                createdAt: new Date().toISOString()
            }), { maxAttempts: 3 });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to store reset token', error);
            // Don't expose token storage error to user
        }
        // Send reset email
        await (0, email_1.sendPasswordResetEmail)(user.email, user.id, resetToken, context);
        errors_1.Logger.info(context, `Password reset email sent to ${user.email}`);
        (0, monitoring_1.captureMessage)(`Password reset requested for ${user.email}`, 'info');
        return {
            status: 200,
            jsonBody: {
                success: true,
                message: 'If the email exists, a reset link will be sent'
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'forgotPassword failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
/**
 * POST /api/reset-password
 * Reset password using token
 */
async function resetPasswordHandler(request, context) {
    errors_1.Logger.info(context, 'resetPassword - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const body = (await request.json());
        const { token, newPassword, userId } = body;
        if (!token || !newPassword || !userId) {
            throw new errors_1.ValidationError('Token, new password, and userId are required');
        }
        // Validate password strength
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
        if (!passwordRegex.test(newPassword)) {
            throw new errors_1.ValidationError('Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number');
        }
        (0, monitoring_1.addBreadcrumb)(`Password reset attempt for user ${userId}`, {}, 'auth');
        // Verify reset token
        const resetRecord = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)(`SELECT userId, isUsed, tokenExpiry FROM PasswordResets 
           WHERE token = @token AND userId = @userId AND isUsed = 0`, { token, userId }), 'Verify reset token');
        if (!resetRecord) {
            throw new errors_1.UnauthorizedError('Invalid or expired reset token');
        }
        // Check token expiry
        if (new Date() > new Date(resetRecord.tokenExpiry)) {
            throw new errors_1.UnauthorizedError('Reset token has expired');
        }
        // Hash new password
        const passwordHash = await bcrypt.hash(newPassword, 10);
        // Update user password
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`UPDATE Users SET passwordHash = @passwordHash, updatedAt = @updatedAt 
           WHERE id = @userId`, {
            userId,
            passwordHash,
            updatedAt: new Date().toISOString()
        }), { maxAttempts: 3 });
        // Mark token as used
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`UPDATE PasswordResets SET isUsed = 1, usedAt = @usedAt 
           WHERE token = @token`, {
            token,
            usedAt: new Date().toISOString()
        }), { maxAttempts: 3 });
        errors_1.Logger.info(context, `Password reset successful for user ${userId}`);
        (0, monitoring_1.captureMessage)(`Password reset completed for user ${userId}`, 'info');
        return {
            status: 200,
            jsonBody: {
                success: true,
                message: 'Password has been reset. You can now log in with your new password.'
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'resetPassword failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('forgotPassword', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: forgotPasswordHandler,
    route: 'forgot-password'
});
functions_1.app.http('resetPassword', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: resetPasswordHandler,
    route: 'reset-password'
});
//# sourceMappingURL=index.js.map