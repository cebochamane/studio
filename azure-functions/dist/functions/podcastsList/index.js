"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
async function podcastsListHandler(request, context) {
    errors_1.Logger.info(context, 'podcastsList - GET');
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        const podcasts = await (0, db_1.queryDb)(`SELECT id, userId, lectureId, title, script, audioUrl, voiceName, estimatedDuration, createdAt
       FROM Podcasts
       WHERE userId = @userId
       ORDER BY createdAt DESC`, { userId });
        return { status: 200, jsonBody: { success: true, data: podcasts } };
    }
    catch (error) {
        errors_1.Logger.error(context, 'podcastsList failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('podcastsList', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: podcastsListHandler,
    route: 'podcasts'
});
//# sourceMappingURL=index.js.map