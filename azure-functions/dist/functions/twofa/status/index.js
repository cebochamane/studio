"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const auth_1 = require("@shared/auth");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
async function twoFAStatusHandler(request, context) {
    errors_1.Logger.info(context, '2fa/status - Request started');
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const row = await (0, db_1.queryOneDb)('SELECT enabled FROM TwoFASettings WHERE userId = @userId', { userId: auth.userId });
        const response = {
            success: true,
            data: {
                enabled: Boolean(row?.enabled)
            }
        };
        return { status: 200, jsonBody: response };
    }
    catch (error) {
        errors_1.Logger.error(context, '2fa/status failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('twoFAStatus', {
    methods: ['GET'],
    authLevel: 'anonymous',
    route: '2fa/status',
    handler: twoFAStatusHandler
});
//# sourceMappingURL=index.js.map