"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
const search_1 = require("@shared/search");
async function listNotes(userId) {
    return (0, db_1.queryDb)(`SELECT id, userId, subject, title, content, tags, createdAt, updatedAt
     FROM Notes
     WHERE userId = @userId
     ORDER BY updatedAt DESC`, { userId });
}
async function upsertNote(userId, body) {
    const { id, subject, title, content, tags } = body;
    if (!subject || !title || !content) {
        throw new errors_1.ValidationError('Missing required fields: subject, title, content');
    }
    const now = new Date().toISOString();
    const noteId = id || (0, uuid_1.v4)();
    const tagJson = JSON.stringify(Array.isArray(tags) ? tags : []);
    const existing = await (0, db_1.queryOneDb)('SELECT id FROM Notes WHERE id = @id AND userId = @userId', {
        id: noteId,
        userId
    });
    if (existing) {
        await (0, db_1.executeDb)(`UPDATE Notes
       SET subject = @subject, title = @title, content = @content, tags = @tags, updatedAt = @updatedAt
       WHERE id = @id AND userId = @userId`, { id: noteId, userId, subject, title, content, tags: tagJson, updatedAt: now });
    }
    else {
        await (0, db_1.executeDb)(`INSERT INTO Notes (id, userId, subject, title, content, tags, createdAt, updatedAt)
       VALUES (@id, @userId, @subject, @title, @content, @tags, @createdAt, @updatedAt)`, { id: noteId, userId, subject, title, content, tags: tagJson, createdAt: now, updatedAt: now });
    }
    const saved = await (0, db_1.queryOneDb)('SELECT * FROM Notes WHERE id = @id AND userId = @userId', {
        id: noteId,
        userId
    });
    if (!saved) {
        throw new errors_1.NotFoundError('Note not saved');
    }
    try {
        await (0, search_1.indexLectureTranscript)({
            lectureId: noteId,
            userId,
            title: saved.title,
            transcript: saved.content,
            sourceType: 'note'
        });
    }
    catch {
        // Allow notes to save even when search is not configured
    }
    return saved;
}
async function deleteNote(userId, body) {
    const { id } = body;
    if (!id) {
        throw new errors_1.ValidationError('Missing note id');
    }
    await (0, db_1.executeDb)('DELETE FROM Notes WHERE id = @id AND userId = @userId', { id, userId });
}
async function notesHandler(request, context) {
    errors_1.Logger.info(context, `notes - ${request.method}`);
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        if (request.method === 'GET') {
            const notes = await listNotes(userId);
            const normalized = notes.map(n => ({
                ...n,
                tags: n.tags ? JSON.parse(n.tags) : []
            }));
            return { status: 200, jsonBody: { success: true, data: normalized } };
        }
        const body = await request.json();
        if (request.method === 'POST') {
            const saved = await upsertNote(userId, body);
            return {
                status: 200,
                jsonBody: {
                    success: true,
                    data: { ...saved, tags: saved.tags ? JSON.parse(saved.tags) : [] }
                }
            };
        }
        if (request.method === 'DELETE') {
            await deleteNote(userId, body);
            return { status: 200, jsonBody: { success: true, data: { message: 'Note deleted' } } };
        }
        throw new errors_1.ValidationError('Unsupported method');
    }
    catch (error) {
        errors_1.Logger.error(context, 'notes failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('notes', {
    methods: ['GET', 'POST', 'DELETE'],
    authLevel: 'anonymous',
    handler: notesHandler,
    route: 'notes'
});
//# sourceMappingURL=index.js.map