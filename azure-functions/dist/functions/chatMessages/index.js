"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
async function chatMessagesHandler(request, context) {
    errors_1.Logger.info(context, 'chatMessages - Request started');
    try {
        (0, auth_1.authenticateRequest)(request);
        const conversationId = request.query.get('conversationId');
        if (!conversationId) {
            throw new errors_1.ValidationError('Missing conversationId');
        }
        const messages = await (0, db_1.queryDb)(`SELECT id, conversationId, role, content, sources, createdAt
       FROM Messages
       WHERE conversationId = @conversationId
       ORDER BY createdAt ASC`, { conversationId });
        const normalized = messages.map(m => ({
            ...m,
            sources: m.sources ? JSON.parse(m.sources) : []
        }));
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: normalized
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'chatMessages failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('chatMessages', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: chatMessagesHandler,
    route: 'chat/messages'
});
//# sourceMappingURL=index.js.map