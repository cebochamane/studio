"use strict";
/**
 * Email verification endpoints
 * Send verification email on signup and verify email tokens
 */
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const monitoring_1 = require("@shared/monitoring");
const email_1 = require("@shared/email");
const retry_1 = require("@shared/retry");
const timeout_1 = require("@shared/timeout");
const uuid_1 = require("uuid");
/**
 * POST /api/send-verification
 * Send verification email to user (called after signup)
 */
async function sendVerificationHandler(request, context) {
    errors_1.Logger.info(context, 'sendVerification - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const body = (await request.json());
        const { userId, email } = body;
        if (!userId || !email) {
            throw new errors_1.ValidationError('userId and email are required');
        }
        // Check if email already verified
        const user = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)('SELECT emailVerified FROM Users WHERE id = @userId', { userId }), 'Check user email status');
        if (!user) {
            throw new errors_1.ValidationError('User not found');
        }
        if (user.emailVerified) {
            return {
                status: 200,
                jsonBody: { success: true, message: 'Email is already verified' }
            };
        }
        // Generate verification token (good for 24 hours)
        const verificationToken = (0, email_1.generateSecureToken)();
        const tokenExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
        // Store verification token
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`INSERT INTO EmailVerifications (id, userId, token, tokenExpiry, isVerified, createdAt)
           VALUES (@id, @userId, @token, @tokenExpiry, 0, @createdAt)`, {
            id: (0, uuid_1.v4)(),
            userId,
            token: verificationToken,
            tokenExpiry,
            createdAt: new Date().toISOString()
        }), { maxAttempts: 3 });
        // Send verification email
        await (0, email_1.sendVerificationEmail)(email, userId, verificationToken, context);
        errors_1.Logger.info(context, `Verification email sent to ${email}`);
        (0, monitoring_1.captureMessage)(`Email verification sent to ${email}`, 'info');
        return {
            status: 200,
            jsonBody: { success: true, message: 'Verification email has been sent' }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'sendVerification failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
/**
 * POST /api/verify-email
 * Verify email using token
 */
async function verifyEmailHandler(request, context) {
    errors_1.Logger.info(context, 'verifyEmail - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const body = (await request.json());
        const { token, userId } = body;
        if (!token || !userId) {
            throw new errors_1.ValidationError('Token and userId are required');
        }
        // Verify token exists and is valid
        const verification = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)(`SELECT isVerified, tokenExpiry FROM EmailVerifications 
           WHERE token = @token AND userId = @userId AND isVerified = 0`, { token, userId }), 'Verify email token');
        if (!verification) {
            throw new errors_1.UnauthorizedError('Invalid or expired verification token');
        }
        // Check token expiry
        if (new Date() > new Date(verification.tokenExpiry)) {
            throw new errors_1.UnauthorizedError('Verification token has expired');
        }
        // Mark as verified
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`UPDATE EmailVerifications SET isVerified = 1, verifiedAt = @verifiedAt 
           WHERE token = @token`, {
            token,
            verifiedAt: new Date().toISOString()
        }), { maxAttempts: 3 });
        // Update user table
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`UPDATE Users SET emailVerified = 1, updatedAt = @updatedAt 
           WHERE id = @userId`, {
            userId,
            updatedAt: new Date().toISOString()
        }), { maxAttempts: 3 });
        errors_1.Logger.info(context, `Email verified for user ${userId}`);
        (0, monitoring_1.captureMessage)(`User ${userId} verified email`, 'info');
        return {
            status: 200,
            jsonBody: { success: true, message: 'Email verified successfully. You can now login.' }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'verifyEmail failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('sendVerification', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: sendVerificationHandler,
    route: 'send-verification'
});
functions_1.app.http('verifyEmail', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: verifyEmailHandler,
    route: 'verify-email'
});
//# sourceMappingURL=index.js.map