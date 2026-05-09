import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { executeDb, queryDb, queryOneDb } from '@shared/db';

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

// SM-2 Spaced Repetition Algorithm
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
    `INSERT INTO Flashcards (id, userId, front, back, subject, sourceId, interval, easeFactor, nextReviewDate, reviewCount, createdAt, updatedAt)
     VALUES (@id, @userId, @front, @back, @subject, @sourceId, @interval, @easeFactor, @nextReviewDate, @reviewCount, @createdAt, @updatedAt)`,
    {
      id,
      userId,
      front: body.front.trim(),
      back: body.back.trim(),
      subject: body.subject || null,
      sourceId: body.sourceId || null,
      interval: 1,
      easeFactor: 2.5,
      nextReviewDate: now,
      reviewCount: 0,
      createdAt: now,
      updatedAt: now
    }
  );

  const card = await queryOneDb<FlashcardRecord>(
    'SELECT * FROM Flashcards WHERE id = @id AND userId = @userId',
    { id, userId }
  );

  if (!card) throw new ValidationError('Failed to create flashcard');
  return card;
}

async function listDueCards(userId: string): Promise<FlashcardRecord[]> {
  const now = new Date().toISOString();
  return queryDb<FlashcardRecord>(
    `SELECT * FROM Flashcards
     WHERE userId = @userId AND nextReviewDate <= @now
     ORDER BY nextReviewDate ASC`,
    { userId, now }
  );
}

async function listAllCards(userId: string): Promise<FlashcardRecord[]> {
  return queryDb<FlashcardRecord>(
    `SELECT * FROM Flashcards
     WHERE userId = @userId
     ORDER BY updatedAt DESC`,
    { userId }
  );
}

async function reviewCard(userId: string, cardId: string, quality: number): Promise<FlashcardRecord> {
  if (quality < 0 || quality > 5) throw new ValidationError('Quality must be 0-5');

  const card = await queryOneDb<FlashcardRecord>(
    'SELECT * FROM Flashcards WHERE id = @id AND userId = @userId',
    { id: cardId, userId }
  );

  if (!card) throw new ValidationError('Flashcard not found');

  const stats = calculateNextReview(
    {
      interval: card.interval,
      easeFactor: card.easeFactor,
      lastReviewDate: card.lastReviewDate || new Date().toISOString()
    },
    quality
  );

  const now = new Date().toISOString();
  await executeDb(
    `UPDATE Flashcards
     SET interval = @interval, easeFactor = @easeFactor, nextReviewDate = @nextReviewDate,
         reviewCount = reviewCount + 1, lastReviewDate = @lastReviewDate, updatedAt = @updatedAt
     WHERE id = @id AND userId = @userId`,
    {
      id: cardId,
      userId,
      interval: stats.interval,
      easeFactor: stats.easeFactor,
      nextReviewDate: stats.nextReviewDate,
      lastReviewDate: now,
      updatedAt: now
    }
  );

  const updated = await queryOneDb<FlashcardRecord>(
    'SELECT * FROM Flashcards WHERE id = @id AND userId = @userId',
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
