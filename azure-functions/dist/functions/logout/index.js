"use strict";
/**
 * Logout endpoint
 * Simply confirms logout (client handles token clearing)
 */
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const errors_1 = require("@shared/errors");
const auth_1 = require("@shared/auth");
const monitoring_1 = require("@shared/monitoring");
/**
 * POST /api/logout
 * Clear session (client clears token from localStorage)
 */
async function logoutHandler(request, context) {
    errors_1.Logger.info(context, 'logout - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        // Verify user is authenticated
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        (0, monitoring_1.addBreadcrumb)(`User ${userId} logged out`, { userId }, 'auth');
        errors_1.Logger.info(context, `User ${userId} logged out`);
        (0, monitoring_1.captureMessage)(`User ${userId} logged out`, 'info');
        return {
            status: 200,
            jsonBody: {
                success: true,
                message: 'Logged out successfully. Please clear your token.'
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'logout failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('logout', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: logoutHandler,
    route: 'logout'
});
//# sourceMappingURL=index.js.map