// Quiz AI Service — AI-powered MCQ generation from course knowledge
// Generates structured MCQs with 4 options, explanation, difficulty, topic mapping.

import { v4 as uuidv4 } from 'uuid';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { generateCourseQuiz, AIQuizQuestion } from '@shared/ai';
import { CourseKnowledgeService } from './courseKnowledgeService';

interface GenerateQuizOptions {
  questionCount?: number;
  difficulty?: string;
  weakTopics?: string[];
}

interface SavedQuiz {
  id: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  explanation: string;
  difficulty: string;
  topic: string;
}

export class QuizAiService {
  /**
   * Generate AI quiz questions for a course from the knowledge base.
   * Prioritizes weak topics from GradeGuide if provided.
   */
  static async generateForCourse(
    userId: string,
    courseId: string,
    options: GenerateQuizOptions = {}
  ): Promise<{ questionsGenerated: number; quizzes: SavedQuiz[] }> {
    const questionCount = Math.min(options.questionCount || 5, 20);
    const difficulty = options.difficulty || 'medium';

    // Get course knowledge content
    const content = await CourseKnowledgeService.getKnowledgeForCourse(userId, courseId);
    if (!content || content.length < 100) {
      throw new Error('Insufficient course content for quiz generation. Upload notes or lectures first.');
    }

    // Get existing questions for dedup
    const existing = await queryDb<{ question: string }>(
      `SELECT question FROM GeneratedQuizzes WHERE courseId = @courseId AND userId = @userId`,
      { courseId, userId }
    );
    const existingQuestions = new Set(existing.map(q => q.question.toLowerCase().trim()));

    // Generate via AI
    const aiQuestions = await generateCourseQuiz(content, questionCount, difficulty, options.weakTopics);

    // Filter duplicates
    const newQuestions = aiQuestions.filter(q =>
      !existingQuestions.has(q.question.toLowerCase().trim())
    );

    if (newQuestions.length === 0) {
      return { questionsGenerated: 0, quizzes: [] };
    }

    // Save to GeneratedQuizzes
    const savedQuizzes: SavedQuiz[] = [];
    const now = new Date().toISOString();

    for (const q of newQuestions) {
      const id = uuidv4();
      const diff = this.validateDifficulty(q.difficulty);
      const correct = this.validateCorrectOption(q.correctOption);

      await executeDb(
        `INSERT INTO GeneratedQuizzes (id, userId, courseId, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty, topic, createdAt)
         VALUES (@id, @userId, @courseId, @question, @optionA, @optionB, @optionC, @optionD, @correctOption, @explanation, @difficulty, @topic, @createdAt)`,
        {
          id,
          userId,
          courseId,
          question: q.question.trim(),
          optionA: (q.optionA || '').trim(),
          optionB: (q.optionB || '').trim(),
          optionC: (q.optionC || '').trim(),
          optionD: (q.optionD || '').trim(),
          correctOption: correct,
          explanation: (q.explanation || '').trim(),
          difficulty: diff,
          topic: (q.topic || '').slice(0, 255),
          createdAt: now,
        }
      );

      savedQuizzes.push({
        id,
        question: q.question,
        optionA: q.optionA,
        optionB: q.optionB,
        optionC: q.optionC,
        optionD: q.optionD,
        correctOption: correct,
        explanation: q.explanation || '',
        difficulty: diff,
        topic: q.topic || '',
      });
    }

    return { questionsGenerated: savedQuizzes.length, quizzes: savedQuizzes };
  }

  /**
   * List quizzes for a user, optionally filtered by course.
   */
  static async listQuizzes(
    userId: string,
    courseId?: string
  ): Promise<SavedQuiz[]> {
    if (courseId) {
      return queryDb<SavedQuiz>(
        `SELECT id, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty, topic
         FROM GeneratedQuizzes WHERE userId = @userId AND courseId = @courseId
         ORDER BY createdAt DESC`,
        { userId, courseId }
      );
    }
    return queryDb<SavedQuiz>(
      `SELECT id, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty, topic, courseId
       FROM GeneratedQuizzes WHERE userId = @userId
       ORDER BY createdAt DESC`,
      { userId }
    );
  }

  /**
   * Get a single quiz by ID.
   */
  static async getQuiz(userId: string, quizId: string): Promise<SavedQuiz | null> {
    return queryOneDb<SavedQuiz>(
      `SELECT id, question, optionA, optionB, optionC, optionD, correctOption, explanation, difficulty, topic
       FROM GeneratedQuizzes WHERE id = @quizId AND userId = @userId`,
      { quizId, userId }
    );
  }

  /**
   * Mark a quiz as completed.
   */
  static async completeQuiz(userId: string, quizId: string): Promise<void> {
    await executeDb(
      `UPDATE GeneratedQuizzes SET completed = 1 WHERE id = @quizId AND userId = @userId`,
      { quizId, userId }
    );
  }

  private static validateDifficulty(diff: string): string {
    const valid = ['easy', 'medium', 'hard', 'exam'];
    return valid.includes(diff) ? diff : 'medium';
  }

  private static validateCorrectOption(opt: string): string {
    const valid = ['A', 'B', 'C', 'D'];
    const upper = (opt || 'A').toUpperCase();
    return valid.includes(upper) ? upper : 'A';
  }
}
