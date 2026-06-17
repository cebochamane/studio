"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const auth_1 = require("@shared/auth");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
async function twoFADisableHandler(request, context) {
    errors_1.Logger.info(context, '2fa/disable - Request started');
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        await (0, db_1.executeDb)(`UPDATE TwoFASettings
       SET enabled = 0,
           secret = NULL,
           backupCodes = NULL,
           lastVerified = NULL,
           updatedAt = GETUTCDATE()
       WHERE userId = @userId`, { userId: auth.userId });
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: { disabled: true }
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, '2fa/disable failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('twoFADisable', {
    methods: ['POST'],
    authLevel: 'anonymous',
    route: '2fa/disable',
    handler: twoFADisableHandler
});
//# sourceMappingURL=index.js.map