'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  createUserFlashcardDeck,
  deleteUserFlashcardDeck,
  subscribeToUserFlashcardDecks,
  type CreateUserFlashcardDeckInput,
  type UserFlashcardDeck,
} from '@/lib/firestore/flashcards';

const DEMO_DECKS_STORAGE_KEY = 'uhambo.demo.flashcardDecks.v1';

function loadDemoDecks(): UserFlashcardDeck[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(DEMO_DECKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
    if (!Array.isArray(parsed)) return [];

    return parsed.map((d) => ({
      id: String(d.id ?? ''),
      title: String(d.title ?? ''),
      sourceNoteId: typeof d.sourceNoteId === 'string' ? d.sourceNoteId : undefined,
      cards: Array.isArray(d.cards)
        ? (d.cards as Array<Record<string, unknown>>).map((c, i) => ({
            id: String(c.id ?? `demo-card-${String(d.id ?? 'deck')}-${i}`),
            question: String(c.question ?? ''),
            answer: String(c.answer ?? ''),
          }))
        : [],
      createdAt: new Date(String(d.createdAt ?? new Date().toISOString())),
      updatedAt: new Date(String(d.updatedAt ?? new Date().toISOString())),
    }));
  } catch {
    return [];
  }
}

function saveDemoDecks(decks: UserFlashcardDeck[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    DEMO_DECKS_STORAGE_KEY,
    JSON.stringify(
      decks.map((d) => ({
        ...d,
        createdAt: d.createdAt.toISOString(),
        updatedAt: d.updatedAt.toISOString(),
      }))
    )
  );
}

export function useUserFlashcardDecks(uid?: string) {
  const [decks, setDecks] = useState<UserFlashcardDeck[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setError(null);

    if (!uid) {
      setLoading(true);
      const next = loadDemoDecks();
      setDecks(next.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
      setLoading(false);

      const onStorage = (e: StorageEvent) => {
        if (e.key !== DEMO_DECKS_STORAGE_KEY) return;
        const updated = loadDemoDecks();
        setDecks(updated.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
      };
      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
    }

    setLoading(true);

    const unsubscribe = subscribeToUserFlashcardDecks(
      uid,
      (nextDecks) => {
        setDecks(nextDecks);
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [uid]);

  const createDeck = useCallback(
    async (input: CreateUserFlashcardDeckInput) => {
      if (!uid) {
        const now = new Date();
        const deckId = `demo-deck-${now.getTime()}-${Math.random().toString(16).slice(2)}`;
        const next: UserFlashcardDeck = {
          id: deckId,
          title: input.title,
          sourceNoteId: input.sourceNoteId,
          cards: input.cards.map((c, i) => ({
            id: `demo-card-${deckId}-${i}`,
            question: c.question,
            answer: c.answer,
          })),
          createdAt: now,
          updatedAt: now,
        };

        const current = loadDemoDecks();
        const updated = [next, ...current];
        saveDemoDecks(updated);
        setDecks(updated.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
        return next.id;
      }

      return createUserFlashcardDeck(uid, input);
    },
    [uid]
  );

  const deleteDeck = useCallback(
    async (deckId: string) => {
      if (!uid) {
        const current = loadDemoDecks();
        const updated = current.filter((d) => d.id !== deckId);
        saveDemoDecks(updated);
        setDecks(updated.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
        return;
      }

      return deleteUserFlashcardDeck(uid, deckId);
    },
    [uid]
  );

  return {
    decks,
    loading,
    error,
    createDeck,
    deleteDeck,
  };
}
