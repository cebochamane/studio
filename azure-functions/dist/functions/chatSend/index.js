"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
const ai_1 = require("@shared/ai");
const search_1 = require("@shared/search");
async function ensureConversation(userId, message, conversationId) {
    if (conversationId) {
        const existing = await (0, db_1.queryOneDb)('SELECT id, userId, title FROM Conversations WHERE id = @id', { id: conversationId });
        if (existing && existing.userId === userId) {
            return existing.id;
        }
    }
    const newId = (0, uuid_1.v4)();
    const now = new Date().toISOString();
    const title = message.slice(0, 60);
    await (0, db_1.executeDb)(`INSERT INTO Conversations (id, userId, title, createdAt, updatedAt)
     VALUES (@id, @userId, @title, @createdAt, @updatedAt)`, { id: newId, userId, title, createdAt: now, updatedAt: now });
    return newId;
}
async function getRecentMessages(conversationId) {
    const rows = await (0, db_1.queryDb)(`SELECT TOP 10 role, content
     FROM Messages
     WHERE conversationId = @conversationId
     ORDER BY createdAt DESC`, { conversationId });
    return rows.reverse();
}
async function saveMessage(params) {
    const now = new Date().toISOString();
    await (0, db_1.executeDb)(`INSERT INTO Messages (id, conversationId, role, content, sources, createdAt)
     VALUES (@id, @conversationId, @role, @content, @sources, @createdAt)`, {
        id: (0, uuid_1.v4)(),
        conversationId: params.conversationId,
        role: params.role,
        content: params.content,
        sources: params.sources ? JSON.stringify(params.sources) : null,
        createdAt: now
    });
    await (0, db_1.executeDb)('UPDATE Conversations SET updatedAt = @updatedAt WHERE id = @id', { id: params.conversationId, updatedAt: now });
}
async function chatSendHandler(request, context) {
    errors_1.Logger.info(context, 'chatSend - Request started');
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        const body = (await request.json());
        const { message, lectureId } = body;
        if (!message?.trim()) {
            throw new errors_1.ValidationError('Message is required');
        }
        const conversationId = await ensureConversation(userId, message, body.conversationId);
        await saveMessage({
            conversationId,
            role: 'user',
            content: message
        });
        const recent = await getRecentMessages(conversationId);
        let sources = [];
        try {
            sources = await (0, search_1.searchLectureChunks)({ query: message, userId, topK: 5, lectureId });
        }
        catch (err) {
            errors_1.Logger.warn(context, `Search unavailable: ${err instanceof Error ? err.message : 'unknown error'}`);
            sources = [];
        }
        const sourceBlock = sources.length
            ? sources
                .map((s, idx) => `Source ${idx + 1}: ${s.title}\nExcerpt: ${s.excerpt}`)
                .join('\n\n')
            : 'No sources found.';
        const systemPrompt = `You are an academic study assistant. Answer clearly, cite sources when used, and keep it concise. If sources are missing, say you could not find supporting materials.`;
        const userPrompt = `Student question:\n${message}\n\nSources:\n${sourceBlock}`;
        const aiResponse = await (0, ai_1.generateChatResponse)({
            messages: [
                { role: 'system', content: systemPrompt },
                ...recent.map(msg => ({ role: msg.role, content: msg.content })),
                { role: 'user', content: userPrompt }
            ]
        }).catch(() => 'I could not generate a response right now. Please try again.');
        await saveMessage({
            conversationId,
            role: 'assistant',
            content: aiResponse,
            sources
        });
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: {
                    conversationId,
                    message: aiResponse,
                    sources
                }
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'chatSend failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('chatSend', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: chatSendHandler,
    route: 'chat/send'
});
//# sourceMappingURL=index.js.map