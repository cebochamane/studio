import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { processLeitnerReview, getDueCards, getLeitnerAnalytics, initializeLeitnerState, getDueCardsByBox } from './leitner';

interface FlashcardRequest {
  id?: string;
  front: string;
  back: string;
  subject?: string;
  sourceId?: string;
}

interface ReviewRequest {
  cardId: string;
  quality: number; // 0-5: 0=blackout, 1=wrong, 2=hard, 3=good, 4=easy, 5=trivial
}

interface FlashcardRecord {
  id: string;
  userId: string;
  front: string;
  back: string;
  subject?: string;
  sourceId?: string;
  interval: number;
  easeFactor: number;
  nextReviewDate: string;
  reviewCount: number;
  lastReviewDate?: string;
  createdAt: string;
  updatedAt: string;
}

interface ReviewStats {
  cardId: string;
  interval: number;
  easeFactor: number;
  nextReviewDate: string;
  reviewCount: number;
}

// SM-2 Spaced Repetition Algorithm (deprecated - keeping for migration compatibility)
export function calculateNextReview(current: {
  interval: number;
  easeFactor: number;
  lastReviewDate: string;
}, quality: number): ReviewStats {
  let { interval, easeFactor } = current;

  // Update ease factor
  easeFactor = Math.max(1.3, easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));
  easeFactor = Math.min(2.5, easeFactor); // Cap at 2.5

  // Calculate interval
  if (quality < 3) {
    interval = 1;
  } else if (interval === 1) {
    interval = 3;
  } else {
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

async function createFlashcard(userId: string, body: FlashcardRequest): Promise<FlashcardRecord> {
  if (!body.front?.trim()) throw new ValidationError('Front is required');
  if (!body.back?.trim()) throw new ValidationError('Back is required');

  const id = body.id || uuidv4();
  const now = new Date().toISOString();

  await executeDb(
    `INSERT INTO Flashcards (id, userId, front, back, subject, sourceId, difficulty, tags, createdAt, updatedAt)
     VALUES (@id, @userId, @front, @back, @subject, @sourceId, @difficulty, @tags, @createdAt, @updatedAt)`,
    {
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
    }
  );

  // Initialize Leitner state
  await initializeLeitnerState(userId, id, 2.5);

  const card = await queryOneDb<FlashcardRecord>(
    'SELECT * FROM Flashcards WHERE id = @id AND userId = @userId',
    { id, userId }
  );

  if (!card) throw new ValidationError('Failed to create flashcard');
  return card;
}

async function listDueCards(userId: string): Promise<any[]> {
  const dueCards = await getDueCards(userId);
  return dueCards;
}

async function listAllCards(userId: string): Promise<FlashcardRecord[]> {
  return queryDb<FlashcardRecord>(
    `SELECT f.*, ls.currentBox, ls.confidenceScore, ls.nextReviewDate, ls.reviewCount, ls.masteryLevel
     FROM Flashcards f
     LEFT JOIN LeitnerState ls ON f.id = ls.flashcardId
     WHERE f.userId = @userId
     ORDER BY f.updatedAt DESC`,
    { userId }
  );
}

async function reviewCard(userId: string, cardId: string, quality: number): Promise<any> {
  if (quality < 1 || quality > 5) throw new ValidationError('Quality must be 1-5 (Leitner scale)');

  const card = await queryOneDb<FlashcardRecord>(
    'SELECT * FROM Flashcards WHERE id = @id AND userId = @userId',
    { id: cardId, userId }
  );

  if (!card) throw new ValidationError('Flashcard not found');

  // Process using Leitner algorithm
  const result = await processLeitnerReview(userId, cardId, quality);

  // Return updated card with Leitner state
  const updated = await queryOneDb<any>(
    `SELECT f.*, ls.currentBox, ls.confidenceScore, ls.nextReviewDate, ls.reviewCount, ls.masteryLevel, ls.streak
     FROM Flashcards f
     JOIN LeitnerState ls ON f.id = ls.flashcardId
     WHERE f.id = @id AND f.userId = @userId`,
    { id: cardId, userId }
  );

  if (!updated) throw new ValidationError('Failed to update flashcard');
  return updated;
}

async function deleteCard(userId: string, cardId: string): Promise<void> {
  await executeDb('DELETE FROM Flashcards WHERE id = @id AND userId = @userId', { id: cardId, userId });
}

export async function flashcardsHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, `flashcards - ${request.method}`);

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method === 'GET') {
      const dueOnly = request.query.get('dueOnly') === 'true';
      const cards = dueOnly ? await listDueCards(userId) : await listAllCards(userId);
      return { status: 200, jsonBody: { success: true, data: cards } };
    }

    const body = (await request.json()) as any;

    if (request.method === 'POST') {
      if (!body.cardId && body.front) {
        // Create new flashcard
        const card = await createFlashcard(userId, body as FlashcardRequest);
        return { status: 200, jsonBody: { success: true, data: card } };
      } else if (body.cardId && typeof body.quality === 'number') {
        // Review a card
        const card = await reviewCard(userId, body.cardId, body.quality);
        return { status: 200, jsonBody: { success: true, data: card } };
      }
      throw new ValidationError('Invalid request');
    }

    if (request.method === 'DELETE') {
      await deleteCard(userId, (body as any).cardId);
      return { status: 200, jsonBody: { success: true, data: { message: 'Flashcard deleted' } } };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    Logger.error(context, 'flashcards failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('flashcards', {
  methods: ['GET', 'POST', 'DELETE'],
  authLevel: 'anonymous',
  handler: flashcardsHandler,
  route: 'flashcards'
});
