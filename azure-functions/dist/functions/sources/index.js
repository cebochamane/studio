"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
const search_1 = require("@shared/search");
async function listSources(userId) {
    return (0, db_1.queryDb)(`SELECT id, userId, title, sourceType, content, url, originalName, mimeType, transcript, createdAt, updatedAt
     FROM Sources
     WHERE userId = @userId
     ORDER BY updatedAt DESC`, { userId });
}
async function saveSource(userId, body) {
    if (!body.title?.trim())
        throw new errors_1.ValidationError('Title is required');
    if (!body.sourceType)
        throw new errors_1.ValidationError('sourceType is required');
    const now = new Date().toISOString();
    const id = body.id || (0, uuid_1.v4)();
    const existing = await (0, db_1.queryOneDb)('SELECT id FROM Sources WHERE id = @id AND userId = @userId', {
        id,
        userId
    });
    const content = (body.content || body.transcript || '').trim();
    const transcript = (body.transcript || body.content || '').trim();
    if (existing) {
        await (0, db_1.executeDb)(`UPDATE Sources
       SET title = @title, sourceType = @sourceType, content = @content, url = @url, originalName = @originalName,
           mimeType = @mimeType, transcript = @transcript, updatedAt = @updatedAt
       WHERE id = @id AND userId = @userId`, {
            id,
            userId,
            title: body.title.trim(),
            sourceType: body.sourceType,
            content,
            url: body.url || null,
            originalName: body.originalName || null,
            mimeType: body.mimeType || null,
            transcript,
            updatedAt: now
        });
    }
    else {
        await (0, db_1.executeDb)(`INSERT INTO Sources (id, userId, title, sourceType, content, url, originalName, mimeType, transcript, createdAt, updatedAt)
       VALUES (@id, @userId, @title, @sourceType, @content, @url, @originalName, @mimeType, @transcript, @createdAt, @updatedAt)`, {
            id,
            userId,
            title: body.title.trim(),
            sourceType: body.sourceType,
            content,
            url: body.url || null,
            originalName: body.originalName || null,
            mimeType: body.mimeType || null,
            transcript,
            createdAt: now,
            updatedAt: now
        });
    }
    const saved = await (0, db_1.queryOneDb)('SELECT * FROM Sources WHERE id = @id AND userId = @userId', {
        id,
        userId
    });
    if (!saved)
        throw new errors_1.ValidationError('Failed to save source');
    try {
        if (saved.content) {
            await (0, search_1.indexLectureTranscript)({
                lectureId: saved.id,
                userId,
                title: saved.title,
                transcript: saved.content,
                sourceType: saved.sourceType
            });
        }
    }
    catch {
        // Search indexing is best-effort
    }
    return saved;
}
async function deleteSource(userId, body) {
    if (!body.id)
        throw new errors_1.ValidationError('Source id is required');
    await (0, db_1.executeDb)('DELETE FROM Sources WHERE id = @id AND userId = @userId', { id: body.id, userId });
}
async function sourcesHandler(request, context) {
    errors_1.Logger.info(context, `sources - ${request.method}`);
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        if (request.method === 'GET') {
            const sources = await listSources(userId);
            return { status: 200, jsonBody: { success: true, data: sources } };
        }
        const body = (await request.json());
        if (request.method === 'POST') {
            const saved = await saveSource(userId, body);
            return { status: 200, jsonBody: { success: true, data: saved } };
        }
        if (request.method === 'DELETE') {
            await deleteSource(userId, body);
            return { status: 200, jsonBody: { success: true, data: { message: 'Source deleted' } } };
        }
        throw new errors_1.ValidationError('Unsupported method');
    }
    catch (error) {
        errors_1.Logger.error(context, 'sources failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('sources', {
    methods: ['GET', 'POST', 'DELETE'],
    authLevel: 'anonymous',
    handler: sourcesHandler,
    route: 'sources'
});
//# sourceMappingURL=index.js.map