/**
 * Leitner Spaced Repetition System
 * Implements 6-box system with specific intervals:
 * Box 1: every 1 day
 * Box 2: every 2 days
 * Box 3: every 4 days
 * Box 4: every 7 days
 * Box 5: every 14 days
 * Box 6: every 30 days
 */

import { v4 as uuidv4 } from 'uuid';
import { executeDb, queryDb, queryOneDb } from '@shared/db';

export interface LeitnerState {
  id: string;
  flashcardId: string;
  userId: string;
  currentBox: number; // 1-6
  confidenceScore: number; // 1-5 scale
  lastReviewDate?: string;
  nextReviewDate: string;
  reviewCount: number;
  successCount: number;
  failureCount: number;
  streak: number;
  longestStreak: number;
  easeFactor: number;
  masteryLevel: 'new' | 'learning' | 'review' | 'mature';
  createdAt: string;
  updatedAt: string;
}

export interface ReviewResult {
  previousBox: number;
  newBox: number;
  confidence: number;
  wasCorrect: boolean;
  nextReviewDate: string;
  masteryLevel: string;
  streak: number;
}

export interface LeitnerAnalytics {
  totalCards: number;
  cardsByBox: { [box: number]: number };
  dueToday: number;
  dueByBox: { [box: number]: number };
  masteryDistribution: { [level: string]: number };
  retentionRate: number;
  averageConfidence: number;
}

// Leitner box intervals in days
const BOX_INTERVALS: { [key: number]: number } = {
  1: 1,   // every 1 day
  2: 2,   // every 2 days
  3: 4,   // every 4 days
  4: 7,   // every 7 days
  5: 14,  // every 14 days
  6: 30   // every 30 days
};

/**
 * Calculate next review date based on box number
 */
function calculateNextReviewDate(box: number): string {
  const now = new Date();
  const interval = BOX_INTERVALS[box] || 1;
  now.setDate(now.getDate() + interval);
  return now.toISOString();
}

/**
 * Determine mastery level based on review count and box
 */
function calculateMasteryLevel(reviewCount: number, currentBox: number): 'new' | 'learning' | 'review' | 'mature' {
  if (reviewCount === 0) return 'new';
  if (reviewCount < 5 || currentBox <= 2) return 'learning';
  if (reviewCount < 15 || currentBox <= 4) return 'review';
  return 'mature';
}

/**
 * Process a flashcard review using Leitner algorithm
 */
export async function processLeitnerReview(
  userId: string,
  flashcardId: string,
  confidence: number // 1-5: Again(1), Hard(2), Good(3), Easy(4), Very Easy(5)
): Promise<ReviewResult> {
  // Get current state
  const currentState = await queryOneDb<LeitnerState>(
    'SELECT * FROM LeitnerState WHERE flashcardId = @flashcardId AND userId = @userId',
    { flashcardId, userId }
  );

  if (!currentState) {
    throw new Error('Flashcard state not found');
  }

  const previousBox = currentState.currentBox;
  let newBox = previousBox;
  let wasCorrect = false;

  // Apply Leitner rules
  if (confidence >= 3) { // Good, Easy, or Very Easy
    wasCorrect = true;
    newBox = Math.min(6, previousBox + 1); // Move up one box, max to Box 6
  } else if (confidence === 2) { // Hard
    wasCorrect = true;
    newBox = previousBox; // Stay in same box
  } else { // Again (confidence 1)
    wasCorrect = false;
    newBox = 1; // Return to Box 1
  }

  const nextReviewDate = calculateNextReviewDate(newBox);
  const newStreak = wasCorrect ? currentState.streak + 1 : 0;
  const newLongestStreak = Math.max(newStreak, currentState.longestStreak);
  const newSuccessCount = currentState.successCount + (wasCorrect ? 1 : 0);
  const newFailureCount = currentState.failureCount + (wasCorrect ? 0 : 1);
  const newReviewCount = currentState.reviewCount + 1;
  const newMasteryLevel = calculateMasteryLevel(newReviewCount, newBox);

  // Update Leitner state
  await executeDb(
    `UPDATE LeitnerState 
     SET currentBox = @newBox, confidenceScore = @confidence, lastReviewDate = @lastReviewDate,
         nextReviewDate = @nextReviewDate, reviewCount = @reviewCount, successCount = @successCount,
         failureCount = @failureCount, streak = @streak, longestStreak = @longestStreak,
         masteryLevel = @masteryLevel, updatedAt = @updatedAt
     WHERE flashcardId = @flashcardId AND userId = @userId`,
    {
      flashcardId,
      userId,
      newBox,
      confidence,
      lastReviewDate: new Date().toISOString(),
      nextReviewDate,
      reviewCount: newReviewCount,
      successCount: newSuccessCount,
      failureCount: newFailureCount,
      streak: newStreak,
      longestStreak: newLongestStreak,
      masteryLevel: newMasteryLevel,
      updatedAt: new Date().toISOString()
    }
  );

  // Record review history
  await executeDb(
    `INSERT INTO FlashcardReviews 
     (id, flashcardId, userId, previousBox, newBox, confidence, wasCorrect, reviewDate)
     VALUES (@id, @flashcardId, @userId, @previousBox, @newBox, @confidence, @wasCorrect, @reviewDate)`,
    {
      id: uuidv4(),
      flashcardId,
      userId,
      previousBox,
      newBox,
      confidence,
      wasCorrect,
      reviewDate: new Date().toISOString()
    }
  );

  return {
    previousBox,
    newBox,
    confidence,
    wasCorrect,
    nextReviewDate,
    masteryLevel: newMasteryLevel,
    streak: newStreak
  };
}

/**
 * Get due cards for a user, organized by box
 */
export async function getDueCards(userId: string): Promise<LeitnerState[]> {
  const now = new Date().toISOString();
  return queryDb<LeitnerState>(
    `SELECT ls.*, f.front, f.back, f.subject, f.difficulty, f.tags
     FROM LeitnerState ls
     JOIN Flashcards f ON ls.flashcardId = f.id
     WHERE ls.userId = @userId AND ls.nextReviewDate <= @now
     ORDER BY ls.nextReviewDate ASC, ls.currentBox ASC`,
    { userId, now }
  );
}

/**
 * Get Leitner analytics for a user
 */
export async function getLeitnerAnalytics(userId: string, deckId?: string): Promise<LeitnerAnalytics> {
  const deckFilter = deckId ? 'AND f.deckId = @deckId' : '';
  
  // Get all cards for the user
  const allCards = await queryDb<any>(
    `SELECT ls.currentBox, ls.masteryLevel, ls.confidenceScore, ls.reviewCount
     FROM LeitnerState ls
     JOIN Flashcards f ON ls.flashcardId = f.id
     WHERE ls.userId = @userId ${deckFilter}`,
    { userId, deckId }
  );

  // Get due cards
  const now = new Date().toISOString();
  const dueCards = await queryDb<any>(
    `SELECT ls.currentBox
     FROM LeitnerState ls
     JOIN Flashcards f ON ls.flashcardId = f.id
     WHERE ls.userId = @userId ${deckFilter} AND ls.nextReviewDate <= @now`,
    { userId, deckId, now }
  );

  // Get recent reviews for retention rate
  const recentReviews = await queryDb<any>(
    `SELECT wasCorrect, confidence
     FROM FlashcardReviews
     WHERE userId = @userId AND reviewDate >= DATEADD(day, -30, GETDATE())`,
    { userId }
  );

  // Calculate analytics
  const totalCards = allCards.length;
  const cardsByBox: { [box: number]: number } = {};
  const masteryDistribution: { [level: string]: number } = {};
  let totalConfidence = 0;
  let correctReviews = 0;

  // Initialize counters
  for (let i = 1; i <= 6; i++) {
    cardsByBox[i] = 0;
  }
  masteryDistribution.new = 0;
  masteryDistribution.learning = 0;
  masteryDistribution.review = 0;
  masteryDistribution.mature = 0;

  // Count cards by box and mastery level
  allCards.forEach(card => {
    cardsByBox[card.currentBox] = (cardsByBox[card.currentBox] || 0) + 1;
    masteryDistribution[card.masteryLevel] = (masteryDistribution[card.masteryLevel] || 0) + 1;
    totalConfidence += card.confidenceScore;
  });

  // Count due cards by box
  const dueByBox: { [box: number]: number } = {};
  for (let i = 1; i <= 6; i++) {
    dueByBox[i] = 0;
  }
  dueCards.forEach(card => {
    dueByBox[card.currentBox] = (dueByBox[card.currentBox] || 0) + 1;
  });

  // Calculate retention rate
  recentReviews.forEach(review => {
    if (review.wasCorrect) correctReviews++;
  });
  const retentionRate = recentReviews.length > 0 ? (correctReviews / recentReviews.length) * 100 : 0;
  const averageConfidence = totalCards > 0 ? totalConfidence / totalCards : 0;

  return {
    totalCards,
    cardsByBox,
    dueToday: dueCards.length,
    dueByBox,
    masteryDistribution,
    retentionRate,
    averageConfidence
  };
}

/**
 * Initialize Leitner state for a new flashcard
 */
export async function initializeLeitnerState(
  userId: string,
  flashcardId: string,
  confidence: number = 2.5
): Promise<void> {
  const now = new Date().toISOString();
  const nextReviewDate = calculateNextReviewDate(1); // Start in Box 1

  await executeDb(
    `INSERT INTO LeitnerState 
     (id, flashcardId, userId, currentBox, confidenceScore, nextReviewDate,
      reviewCount, successCount, failureCount, streak, longestStreak, easeFactor, masteryLevel, createdAt, updatedAt)
     VALUES (@id, @flashcardId, @userId, @currentBox, @confidenceScore, @nextReviewDate,
      @reviewCount, @successCount, @failureCount, @streak, @longestStreak, @easeFactor, @masteryLevel, @createdAt, @updatedAt)`,
    {
      id: uuidv4(),
      flashcardId,
      userId,
      currentBox: 1,
      confidenceScore: confidence,
      nextReviewDate,
      reviewCount: 0,
      successCount: 0,
      failureCount: 0,
      streak: 0,
      longestStreak: 0,
      easeFactor: 2.5,
      masteryLevel: 'new',
      createdAt: now,
      updatedAt: now
    }
  );
}

/**
 * Get cards due for review today, grouped by box for UI
 */
export async function getDueCardsByBox(userId: string): Promise<{ [box: number]: any[] }> {
  const now = new Date().toISOString();
  const dueCards = await queryDb<any>(
    `SELECT ls.*, f.front, f.back, f.subject, f.difficulty, f.tags
     FROM LeitnerState ls
     JOIN Flashcards f ON ls.flashcardId = f.id
     WHERE ls.userId = @userId AND ls.nextReviewDate <= @now
     ORDER BY ls.currentBox ASC, ls.nextReviewDate ASC`,
    { userId, now }
  );

  const result: { [box: number]: any[] } = {};
  for (let i = 1; i <= 6; i++) {
    result[i] = [];
  }

  dueCards.forEach(card => {
    result[card.currentBox].push(card);
  });

  return result;
}
