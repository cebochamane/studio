import { useCallback, useMemo, useState } from 'react';
import { generateFlashcardsFromNotes } from './flashcardGenerator';

export interface Flashcard {
  id: string;
  front: string;
  back: string;
  createdAt: string;
  lastReviewedAt: string | null;
  dueDate: string; // YYYY-MM-DD
  intervalIndex: number; // 0..3 -> 1,3,7,14
}

export interface Deck {
  id: string;
  subject: string;
  title: string;
  createdAt: string;
  cards: Flashcard[];
}

const INTERVALS = [1, 3, 7, 14];

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function addDays(dateYYYYMMDD: string, days: number): string {
  const [y, m, d] = dateYYYYMMDD.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().split('T')[0];
}

function newId(prefix: string) {
  return crypto.randomUUID?.() ?? `${prefix}_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export function useFlashcards() {
  const [decks, setDecks] = useState<Deck[]>([]);

  const createDeck = useCallback((subject: string, title: string) => {
    const now = new Date().toISOString();
    const deck: Deck = {
      id: newId('deck'),
      subject: subject.trim(),
      title: title.trim(),
      createdAt: now,
      cards: [],
    };
    setDecks(prev => [deck, ...prev]);
    return deck;
  }, []);

  const deleteDeck = useCallback((deckId: string) => {
    setDecks(prev => prev.filter(d => d.id !== deckId));
  }, []);

  const addCardsFromNotes = useCallback((deckId: string, notes: string, maxCards = 20) => {
    const generated = generateFlashcardsFromNotes(notes, maxCards);
    const today = getToday();
    const now = new Date().toISOString();
    setDecks(prev => prev.map(d => {
      if (d.id !== deckId) return d;
      const newCards: Flashcard[] = generated.map(c => ({
        id: newId('card'),
        front: c.front,
        back: c.back,
        createdAt: now,
        lastReviewedAt: null,
        dueDate: today,
        intervalIndex: 0,
      }));
      return { ...d, cards: [...newCards, ...d.cards] };
    }));
  }, []);

  const getDeck = useCallback((deckId: string) => decks.find(d => d.id === deckId) ?? null, [decks]);

  const getDueCards = useCallback((deckId: string, asOf = getToday()) => {
    const deck = decks.find(d => d.id === deckId);
    if (!deck) return [] as Flashcard[];
    return deck.cards
      .filter(c => c.dueDate <= asOf)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }, [decks]);

  const dueCounts = useMemo(() => {
    const today = getToday();
    const map = new Map<string, number>();
    for (const d of decks) {
      map.set(d.id, d.cards.filter(c => c.dueDate <= today).length);
    }
    return map;
  }, [decks]);

  const reviewCard = useCallback((deckId: string, cardId: string, grade: 'again' | 'good') => {
    const today = getToday();
    const now = new Date().toISOString();
    setDecks(prev => prev.map(d => {
      if (d.id !== deckId) return d;
      return {
        ...d,
        cards: d.cards.map(c => {
          if (c.id !== cardId) return c;
          const nextIndex = grade === 'good'
            ? Math.min(c.intervalIndex + 1, INTERVALS.length - 1)
            : 0;
          const dueInDays = INTERVALS[nextIndex] ?? 1;
          return {
            ...c,
            lastReviewedAt: now,
            intervalIndex: nextIndex,
            dueDate: addDays(today, dueInDays),
          };
        }),
      };
    }));
  }, []);

  return {
    decks,
    dueCounts,
    createDeck,
    deleteDeck,
    addCardsFromNotes,
    getDeck,
    getDueCards,
    reviewCard,
  };
}
