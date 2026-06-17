"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.flashcardsHandler = exports.calculateNextReview = void 0;
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
const leitner_1 = require("./leitner");
// SM-2 Spaced Repetition Algorithm (deprecated - keeping for migration compatibility)
function calculateNextReview(current, quality) {
    let { interval, easeFactor } = current;
    // Update ease factor
    easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
    easeFactor = Math.min(2.5, easeFactor); // Cap at 2.5
    // Calculate interval
    if (quality < 3) {
        interval = 1;
    }
    else if (interval === 1) {
        interval = 3;
    }
    else {
        interval = Math.round(interval * easeFactor);
    }
    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + interval);
    return {
        cardId: '',
        interval,
        easeFactor,
        nextReviewDate: nextReviewDate.toISOString(),
        reviewCount: 0
    };
}
exports.calculateNextReview = calculateNextReview;
async function createFlashcard(userId, body) {
    if (!body.front?.trim())
        throw new errors_1.ValidationError('Front is required');
    if (!body.back?.trim())
        throw new errors_1.ValidationError('Back is required');
    const id = body.id || (0, uuid_1.v4)();
    const now = new Date().toISOString();
    await (0, db_1.executeDb)(`INSERT INTO Flashcards (id, userId, front, back, subject, sourceId, difficulty, tags, createdAt, updatedAt)
     VALUES (@id, @userId, @front, @back, @subject, @sourceId, @difficulty, @tags, @createdAt, @updatedAt)`, {
        id,
        userId,
        front: body.front.trim(),
        back: body.back.trim(),
        subject: body.subject || null,
        sourceId: body.sourceId || null,
        difficulty: 'medium',
        tags: null,
        createdAt: now,
        updatedAt: now
    });
    // Initialize Leitner state
    await (0, leitner_1.initializeLeitnerState)(userId, id, 2.5);
    const card = await (0, db_1.queryOneDb)('SELECT * FROM Flashcards WHERE id = @id AND userId = @userId', { id, userId });
    if (!card)
        throw new errors_1.ValidationError('Failed to create flashcard');
    return card;
}
async function listDueCards(userId) {
    const dueCards = await (0, leitner_1.getDueCards)(userId);
    return dueCards;
}
async function listAllCards(userId) {
    return (0, db_1.queryDb)(`SELECT f.*, ls.currentBox, ls.confidenceScore, ls.nextReviewDate, ls.reviewCount, ls.masteryLevel
     FROM Flashcards f
     LEFT JOIN LeitnerState ls ON f.id = ls.flashcardId
     WHERE f.userId = @userId
     ORDER BY f.updatedAt DESC`, { userId });
}
async function reviewCard(userId, cardId, quality) {
    if (quality < 1 || quality > 5)
        throw new errors_1.ValidationError('Quality must be 1-5 (Leitner scale)');
    const card = await (0, db_1.queryOneDb)('SELECT * FROM Flashcards WHERE id = @id AND userId = @userId', { id: cardId, userId });
    if (!card)
        throw new errors_1.ValidationError('Flashcard not found');
    // Process using Leitner algorithm
    const result = await (0, leitner_1.processLeitnerReview)(userId, cardId, quality);
    // Return updated card with Leitner state
    const updated = await (0, db_1.queryOneDb)(`SELECT f.*, ls.currentBox, ls.confidenceScore, ls.nextReviewDate, ls.reviewCount, ls.masteryLevel, ls.streak
     FROM Flashcards f
     JOIN LeitnerState ls ON f.id = ls.flashcardId
     WHERE f.id = @id AND f.userId = @userId`, { id: cardId, userId });
    if (!updated)
        throw new errors_1.ValidationError('Failed to update flashcard');
    return updated;
}
async function deleteCard(userId, cardId) {
    await (0, db_1.executeDb)('DELETE FROM Flashcards WHERE id = @id AND userId = @userId', { id: cardId, userId });
}
async function flashcardsHandler(request, context) {
    errors_1.Logger.info(context, `flashcards - ${request.method}`);
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        if (request.method === 'GET') {
            const dueOnly = request.query.get('dueOnly') === 'true';
            const cards = dueOnly ? await listDueCards(userId) : await listAllCards(userId);
            return { status: 200, jsonBody: { success: true, data: cards } };
        }
        const body = (await request.json());
        if (request.method === 'POST') {
            if (!body.cardId && body.front) {
                // Create new flashcard
                const card = await createFlashcard(userId, body);
                return { status: 200, jsonBody: { success: true, data: card } };
            }
            else if (body.cardId && typeof body.quality === 'number') {
                // Review a card
                const card = await reviewCard(userId, body.cardId, body.quality);
                return { status: 200, jsonBody: { success: true, data: card } };
            }
            throw new errors_1.ValidationError('Invalid request');
        }
        if (request.method === 'DELETE') {
            await deleteCard(userId, body.cardId);
            return { status: 200, jsonBody: { success: true, data: { message: 'Flashcard deleted' } } };
        }
        throw new errors_1.ValidationError('Unsupported method');
    }
    catch (error) {
        errors_1.Logger.error(context, 'flashcards failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
exports.flashcardsHandler = flashcardsHandler;
functions_1.app.http('flashcards', {
    methods: ['GET', 'POST', 'DELETE'],
    authLevel: 'anonymous',
    handler: flashcardsHandler,
    route: 'flashcards'
});
//# sourceMappingURL=index.js.map