"use strict";
/**
 * Logout endpoint
 * Blacklists the current access token and revokes the refresh token
 * so they cannot be reused after logout.
 */
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const errors_1 = require("@shared/errors");
const auth_1 = require("@shared/auth");
const monitoring_1 = require("@shared/monitoring");
const tokenManager_1 = require("@shared/tokenManager");
/**
 * POST /api/logout
 * Blacklists the access token so it cannot be reused.
 * Client should also clear the refresh token from storage.
 */
async function logoutHandler(request, context) {
    errors_1.Logger.info(context, 'logout - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        // Verify user is authenticated
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        // Blacklist the access token
        const accessToken = (0, auth_1.extractToken)(request);
        if (accessToken) {
            try {
                await (0, tokenManager_1.blacklistAccessToken)(accessToken, userId);
            }
            catch (blacklistError) {
                // Non-fatal: if blacklisting fails, still return success
                // The token will naturally expire
                errors_1.Logger.error(context, 'Failed to blacklist token on logout', blacklistError);
            }
        }
        (0, monitoring_1.addBreadcrumb)(`User ${userId} logged out`, { userId }, 'auth');
        errors_1.Logger.info(context, `User ${userId} logged out`);
        (0, monitoring_1.captureMessage)(`User ${userId} logged out`, 'info');
        return {
            status: 200,
            jsonBody: {
                success: true,
                message: 'Logged out successfully.'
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