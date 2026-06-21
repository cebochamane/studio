/**
 * AI Flashcard Generation Service
 *
 * Generates structured flashcards from study content.
 * Uses the AI Provider abstraction layer with structured JSON output.
 */

import { getAIProvider } from '@/ai';

export interface Flashcard {
  question: string;
  answer: string;
  cardType: 'definition' | 'concept' | 'process' | 'formula';
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
}

export interface FlashcardGenerationOptions {
  cardCount?: number;
  weakTopics?: string[];
}

const FLASHCARD_SYSTEM_PROMPT = `You generate educational flashcards from course content. 
Return ONLY a valid JSON array.
Each object must have: "question", "answer", "cardType" (one of: definition, concept, process, formula), 
"difficulty" (one of: easy, medium, hard), "topic".
Generate a mix of card types. Be specific and educational.
Questions should test understanding, not just recall.`;

/**
 * Generate flashcards from study content.
 */
export async function generateFlashcards(
  content: string,
  options: FlashcardGenerationOptions = {}
): Promise<Flashcard[]> {
  const provider = getAIProvider();
  const cardCount = Math.min(options.cardCount || 10, 25);
  const weakTopicHint = options.weakTopics?.length
    ? `\n\nPrioritize these weak topics: ${options.weakTopics.join(', ')}.`
    : '';

  const userPrompt = `Generate ${cardCount} flashcards from this course content:${weakTopicHint}\n\n${content.slice(0, 6000)}`;

  try {
    const cards = await provider.complete<Flashcard[]>(
      FLASHCARD_SYSTEM_PROMPT,
      userPrompt,
      { temperature: 0.4, maxTokens: 4000 }
    );
    return Array.isArray(cards) ? cards : [];
  } catch (error) {
    console.error('[FlashcardService] Failed to generate flashcards:', error);
    return [];
  }
}

/**
 * Generate flashcards focused on specific weak topics.
 */
export async function generateWeakTopicFlashcards(
  content: string,
  weakTopics: string[],
  cardCount: number = 10
): Promise<Flashcard[]> {
  return generateFlashcards(content, {
    cardCount,
    weakTopics,
  });
}