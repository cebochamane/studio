// Flashcard AI Service — AI-powered flashcard generation from course knowledge
// Generates definition, concept, process, and formula cards using OpenAI.

import { v4 as uuidv4 } from 'uuid';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { generateCourseFlashcards, AIFlashcard } from '@shared/ai';
import { CourseKnowledgeService } from './courseKnowledgeService';

interface GenerateOptions {
  cardCount?: number;
  regenerate?: boolean;
  weakTopics?: string[];
}

interface SavedCard {
  id: string;
  front: string;
  back: string;
  cardType: string;
  difficulty: string;
  topic: string;
}

export class FlashcardAiService {
  /**
   * Generate AI flashcards for a course from the knowledge base.
   * Deduplicates against existing cards and saves with Leitner initialization.
   */
  static async generateForCourse(
    userId: string,
    courseId: string,
    options: GenerateOptions = {}
  ): Promise<{ cardsGenerated: number; cards: SavedCard[] }> {
    const cardCount = Math.min(options.cardCount || 10, 25);

    // Get course knowledge content
    const content = await CourseKnowledgeService.getKnowledgeForCourse(userId, courseId);
    if (!content || content.length < 100) {
      throw new Error('Insufficient course content for flashcard generation. Upload notes or lectures first.');
    }

    // If regenerate, delete existing AI-generated cards for this course
    if (options.regenerate) {
      await executeDb(
        `DELETE FROM Flashcards WHERE courseId = @courseId AND userId = @userId AND cardType IS NOT NULL`,
        { courseId, userId }
      );
    }

    // Get existing card fronts for dedup
    const existingCards = await queryDb<{ front: string }>(
      `SELECT front FROM Flashcards WHERE courseId = @courseId AND userId = @userId`,
      { courseId, userId }
    );
    const existingFronts = new Set(existingCards.map(c => c.front.toLowerCase().trim()));

    // Generate via AI
    const aiCards = await generateCourseFlashcards(content, cardCount, options.weakTopics);

    // Filter out duplicates
    const newCards = aiCards.filter(card =>
      !existingFronts.has(card.question.toLowerCase().trim())
    );

    if (newCards.length === 0) {
      return { cardsGenerated: 0, cards: [] };
    }

    // Save cards
    const savedCards: SavedCard[] = [];
    const now = new Date().toISOString();

    for (const card of newCards) {
      const id = uuidv4();
      const cardType = this.validateCardType(card.cardType);
      const difficulty = this.validateDifficulty(card.difficulty);
      const topic = (card.topic || '').slice(0, 255);

      await executeDb(
        `INSERT INTO Flashcards (id, userId, front, back, subject, sourceId, courseId, topic, cardType, difficulty, interval, easeFactor, nextReviewDate, reviewCount, createdAt, updatedAt)
         VALUES (@id, @userId, @front, @back, @subject, @sourceId, @courseId, @topic, @cardType, @difficulty, @interval, @easeFactor, @nextReviewDate, @reviewCount, @createdAt, @updatedAt)`,
        {
          id,
          userId,
          front: card.question.trim(),
          back: card.answer.trim(),
          subject: null,
          sourceId: null,
          courseId,
          topic,
          cardType,
          difficulty,
          interval: 1,
          easeFactor: 2.5,
          nextReviewDate: now,
          reviewCount: 0,
          createdAt: now,
          updatedAt: now,
        }
      );

      // Initialize Leitner state
      try {
        await executeDb(
          `INSERT INTO LeitnerState (flashcardId, userId, currentBox, confidenceScore, reviewCount, masteryLevel, streak, createdAt, updatedAt)
           VALUES (@flashcardId, @userId, 1, 0.0, 0, 'novice', 0, @createdAt, @updatedAt)`,
          {
            flashcardId: id,
            userId,
            createdAt: now,
            updatedAt: now,
          }
        );
      } catch {
        // Leitner state init is best-effort
      }

      savedCards.push({ id, front: card.question, back: card.answer, cardType, difficulty, topic });
    }

    return { cardsGenerated: savedCards.length, cards: savedCards };
  }

  private static validateCardType(type: string): string {
    const valid = ['definition', 'concept', 'process', 'formula'];
    return valid.includes(type) ? type : 'concept';
  }

  private static validateDifficulty(diff: string): string {
    const valid = ['easy', 'medium', 'hard'];
    return valid.includes(diff) ? diff : 'medium';
  }
}
