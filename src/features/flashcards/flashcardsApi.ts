import { apiGet, apiPost, apiDelete } from '@/lib/api';

export interface Flashcard {
  id: string;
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

export async function listFlashcards(dueOnly = false): Promise<Flashcard[]> {
  const res = await apiGet<Flashcard[]>(`flashcards?dueOnly=${dueOnly}`);
  return res.success && res.data ? res.data : [];
}

export async function getLeitnerAnalytics(deckId?: string): Promise<any> {
  const params = deckId ? `?deckId=${deckId}` : '';
  const res = await apiGet<any>(`flashcards/analytics${params}`);
  return res.success && res.data ? res.data : null;
}

export async function getDueCardsByBox(): Promise<{ [box: number]: Flashcard[] }> {
  const res = await apiGet<{ [box: number]: Flashcard[] }>('flashcards/due-by-box');
  return res.success && res.data ? res.data : {};
}

export async function createFlashcard(card: {
  front: string;
  back: string;
  subject?: string;
  sourceId?: string;
}): Promise<Flashcard> {
  const res = await apiPost<Flashcard>('flashcards', card);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to create flashcard');
  return res.data;
}

export async function reviewFlashcard(cardId: string, confidence: number): Promise<Flashcard> {
  const res = await apiPost<Flashcard>('flashcards', { cardId, confidence });
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to review flashcard');
  return res.data;
}

export async function deleteFlashcard(cardId: string): Promise<void> {
  await apiDelete('flashcards', { cardId });
}

export type FlashcardDifficulty = 'semi-pro' | 'professional' | 'world-class' | 'legendary' | 'ultimate';

export const DIFFICULTY_CONFIG: Record<FlashcardDifficulty, {
  label: string;
  description: string;
}> = {
  'semi-pro':     { label: 'Semi-Pro',     description: 'Basic recall — definitions, terms, and facts' },
  'professional': { label: 'Professional', description: 'Application — explain and use concepts' },
  'world-class':  { label: 'World Class',  description: 'Analysis — compare, contrast, and reason' },
  'legendary':    { label: 'Legendary',    description: 'Synthesis — edge cases and deep distinctions' },
  'ultimate':     { label: 'Ultimate',     description: 'Mastery — cross-topic reasoning, no hints' },
};

export const FLASHCARD_GENERATE_COUNT = 10;

export async function autoGenerateFlashcards(
  sourceId: string,
  difficulty: FlashcardDifficulty = 'professional',
  subject?: string,
): Promise<{ cardsGenerated: number; cards: { id: string; front: string; back: string }[] }> {
  const res = await apiPost<{ cardsGenerated: number; cards: { id: string; front: string; back: string }[] }>(
    'flashcards/auto-generate',
    { sourceId, subject, cardCount: FLASHCARD_GENERATE_COUNT, difficulty }
  );
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to generate flashcards');
  return res.data;
}

export function getDaysSinceReview(lastReviewDate?: string): string {
  if (!lastReviewDate) return 'Never';
  const days = Math.floor((Date.now() - new Date(lastReviewDate).getTime()) / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}
