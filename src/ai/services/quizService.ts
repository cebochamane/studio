/**
 * AI Quiz Generation Service
 *
 * Generates multiple-choice quiz questions from study content.
 * Uses the AI Provider abstraction layer with structured JSON output.
 */

import { getAIProvider } from '@/ai';

export interface QuizQuestion {
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'exam';
  topic: string;
}

export interface QuizGenerationOptions {
  questionCount?: number;
  difficulty?: string;
  weakTopics?: string[];
}

const QUIZ_SYSTEM_PROMPT = `You generate multiple-choice quiz questions from course content. 
Return ONLY a valid JSON array.
Each object must have: "question", "optionA", "optionB", "optionC", "optionD", 
"correctOption" (one of: A, B, C, D), "explanation", "difficulty" (one of: easy, medium, hard, exam), "topic".
Ensure distractors are plausible but clearly wrong. 
Explanations should clarify why the correct answer is right.
Make questions relevant to South African curriculum standards.`;

/**
 * Generate quiz questions from study content.
 */
export async function generateQuiz(
  content: string,
  options: QuizGenerationOptions = {}
): Promise<QuizQuestion[]> {
  const provider = getAIProvider();
  const questionCount = Math.min(options.questionCount || 5, 20);
  const difficulty = options.difficulty || 'medium';
  const weakTopicHint = options.weakTopics?.length
    ? `\n\nPrioritize these weak topics: ${options.weakTopics.join(', ')}.`
    : '';

  const userPrompt = `Generate ${questionCount} ${difficulty}-difficulty MCQ questions from this course content:${weakTopicHint}\n\n${content.slice(0, 6000)}`;

  try {
    const questions = await provider.complete<QuizQuestion[]>(
      QUIZ_SYSTEM_PROMPT,
      userPrompt,
      { temperature: 0.4, maxTokens: 3000 }
    );
    return Array.isArray(questions) ? questions : [];
  } catch (error) {
    console.error('[QuizService] Failed to generate quiz:', error);
    return [];
  }
}

/**
 * Generate a quiz focused on specific weak topics.
 */
export async function generateWeakTopicQuiz(
  content: string,
  weakTopics: string[],
  questionCount: number = 5
): Promise<QuizQuestion[]> {
  return generateQuiz(content, {
    questionCount,
    difficulty: 'medium',
    weakTopics,
  });
}