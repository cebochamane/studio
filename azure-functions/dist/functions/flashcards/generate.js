"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.autoGenerateFlashcardsHandler = void 0;
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
/**
 * Extract key concepts from source content and generate flashcard questions/answers
 * Uses simple pattern matching and key phrase extraction
 */
async function extractKeyConceptsFromContent(content, cardCount = 5) {
    if (!content || content.length < 100) {
        throw new errors_1.ValidationError('Source content too short for auto-generation (minimum 100 characters)');
    }
    // Simple heuristic: split by sentences and find key terms
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 10);
    const cards = [];
    // Extract concepts from every nth sentence to get variety
    const step = Math.max(1, Math.floor(sentences.length / cardCount));
    for (let i = 0; i < Math.min(cardCount, sentences.length); i += step) {
        const sentence = sentences[i * step]?.trim();
        if (!sentence)
            continue;
        // Simple pattern: try to extract definition-like content
        // e.g., "X is a..." -> question: "What is X?" answer: "A..."
        const isMatch = sentence.match(/^([^:]+?)\s+(?:is|are|was|were|means?)\s+(.+?)$/i);
        if (isMatch) {
            const [, term, definition] = isMatch;
            cards.push({
                front: `What is ${term.trim()}?`,
                back: `${definition.trim()}`,
                subject: '',
                sourceId: '' // Will be set by caller
            });
        }
        else {
            // Fallback: create a fill-in-the-blank style card
            const words = sentence.split(/\s+/);
            if (words.length > 5) {
                const keyWord = words[Math.floor(words.length / 2)];
                const blanked = sentence.replace(new RegExp(`\\b${keyWord}\\b`), '______');
                cards.push({
                    front: blanked,
                    back: keyWord,
                    subject: '',
                    sourceId: ''
                });
            }
        }
        if (cards.length >= cardCount)
            break;
    }
    // If we didn't generate enough cards, create question cards from each sentence
    if (cards.length < cardCount) {
        const remaining = cardCount - cards.length;
        for (let i = 0; i < remaining && i < sentences.length; i++) {
            const sentence = sentences[i]?.trim();
            if (sentence && !cards.some(c => c.front.includes(sentence.substring(0, 20)))) {
                cards.push({
                    front: `Explain or summarize: "${sentence.substring(0, 60)}..."`,
                    back: sentence,
                    subject: '',
                    sourceId: ''
                });
            }
        }
    }
    return cards.slice(0, cardCount);
}
/**
 * Retrieve a source by ID for the user
 */
async function getSourceForUser(userId, sourceId) {
    const source = await (0, db_1.queryOneDb)(`SELECT title, content, transcript FROM Sources WHERE id = @id AND userId = @userId`, { id: sourceId, userId });
    if (!source) {
        throw new errors_1.ValidationError('Source not found');
    }
    // Use content if available, otherwise transcript
    const fullContent = source.content || source.transcript || '';
    if (!fullContent) {
        throw new errors_1.ValidationError('Source has no content to extract from');
    }
    return {
        title: source.title,
        content: fullContent
    };
}
/**
 * Save generated flashcards to database
 */
async function saveGeneratedCards(userId, sourceId, sourceTitle, subject, generatedCards) {
    const savedCards = [];
    const now = new Date().toISOString();
    const finalSubject = subject || sourceTitle;
    for (const card of generatedCards) {
        const id = (0, uuid_1.v4)();
        await (0, db_1.executeDb)(`INSERT INTO Flashcards (id, userId, front, back, subject, sourceId, interval, easeFactor, nextReviewDate, reviewCount, createdAt, updatedAt)
       VALUES (@id, @userId, @front, @back, @subject, @sourceId, @interval, @easeFactor, @nextReviewDate, @reviewCount, @createdAt, @updatedAt)`, {
            id,
            userId,
            front: card.front,
            back: card.back,
            subject: finalSubject,
            sourceId,
            interval: 1,
            easeFactor: 2.5,
            nextReviewDate: now,
            reviewCount: 0,
            createdAt: now,
            updatedAt: now
        });
        savedCards.push({ id, front: card.front, back: card.back });
    }
    return savedCards;
}
async function autoGenerateFlashcardsHandler(request, context) {
    errors_1.Logger.info(context, `flashcards/auto-generate - ${request.method}`);
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        if (request.method === 'POST') {
            const body = (await request.json());
            if (!body.sourceId) {
                throw new errors_1.ValidationError('sourceId is required');
            }
            const cardCount = Math.min(body.cardCount || 5, 20); // Cap at 20 cards
            // Get source content
            const source = await getSourceForUser(userId, body.sourceId);
            // Generate cards from content
            const generatedCards = await extractKeyConceptsFromContent(source.content, cardCount);
            if (generatedCards.length === 0) {
                throw new errors_1.ValidationError('Could not generate any flashcards from this source');
            }
            // Save cards to database
            const savedCards = await saveGeneratedCards(userId, body.sourceId, source.title, body.subject, generatedCards);
            errors_1.Logger.info(context, `Generated ${savedCards.length} flashcards from source`);
            return {
                status: 200,
                jsonBody: {
                    success: true,
                    data: {
                        cardsGenerated: savedCards.length,
                        cards: savedCards
                    }
                }
            };
        }
        return { status: 405, jsonBody: { success: false, error: 'Method not allowed' } };
    }
    catch (error) {
        errors_1.Logger.error(context, 'auto-generate flashcards failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
exports.autoGenerateFlashcardsHandler = autoGenerateFlashcardsHandler;
functions_1.app.http('flashcardsAutoGenerate', {
    methods: ['POST', 'OPTIONS'],
    authLevel: 'anonymous',
    handler: autoGenerateFlashcardsHandler
});
//# sourceMappingURL=generate.js.map