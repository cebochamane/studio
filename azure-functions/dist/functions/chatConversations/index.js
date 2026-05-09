"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
async function chatConversationsHandler(request, context) {
    errors_1.Logger.info(context, 'chatConversations - Request started');
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        const conversations = await (0, db_1.queryDb)(`SELECT id, title, createdAt, updatedAt
       FROM Conversations
       WHERE userId = @userId
       ORDER BY updatedAt DESC`, { userId });
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: conversations
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'chatConversations failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('chatConversations', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: chatConversationsHandler,
    route: 'chat/conversations'
});
//# sourceMappingURL=index.js.map