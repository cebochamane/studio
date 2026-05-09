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
const bcrypt = __importStar(require("bcryptjs"));
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
async function changePasswordHandler(request, context) {
    errors_1.Logger.info(context, 'changePassword - Request started');
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        if (request.method !== 'POST') {
            throw new errors_1.ValidationError('Only POST method supported');
        }
        const body = (await request.json());
        const { currentPassword, newPassword } = body;
        // Validate required fields
        if (!currentPassword || !newPassword) {
            throw new errors_1.ValidationError('Missing required fields: currentPassword, newPassword');
        }
        // Validate new password strength
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/;
        if (!passwordRegex.test(newPassword)) {
            throw new errors_1.ValidationError('Password must be at least 8 characters with 1 uppercase, 1 lowercase, and 1 number');
        }
        // Check if new password is same as current password
        if (currentPassword === newPassword) {
            throw new errors_1.ValidationError('New password must be different from current password');
        }
        // Get user's current password hash
        const user = await (0, db_1.queryOneDb)('SELECT id, passwordHash FROM Users WHERE id = @id', { id: userId });
        if (!user || !user.passwordHash) {
            throw new errors_1.UnauthorizedError('User not found or no password set');
        }
        // Verify current password
        const passwordMatch = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!passwordMatch) {
            throw new errors_1.UnauthorizedError('Current password is incorrect');
        }
        // Hash new password
        const newPasswordHash = await bcrypt.hash(newPassword, 10);
        // Update password
        await (0, db_1.executeDb)('UPDATE Users SET passwordHash = @passwordHash, updatedAt = @updatedAt WHERE id = @id', {
            id: userId,
            passwordHash: newPasswordHash,
            updatedAt: new Date().toISOString()
        });
        return {
            status: 200,
            jsonBody: {
                success: true,
                message: 'Password changed successfully'
            }
        };
    }
    catch (error) {
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('changePassword', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: changePasswordHandler,
    route: 'change-password'
});
//# sourceMappingURL=index.js.map