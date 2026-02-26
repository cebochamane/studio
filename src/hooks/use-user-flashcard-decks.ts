'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  createUserFlashcardDeck,
  deleteUserFlashcardDeck,
  subscribeToUserFlashcardDecks,
  type CreateUserFlashcardDeckInput,
  type UserFlashcardDeck,
} from '@/lib/firestore/flashcards';

export function useUserFlashcardDecks(uid?: string) {
  const [decks, setDecks] = useState<UserFlashcardDeck[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setError(null);

    if (!uid) {
      setDecks([]);
      setLoading(false);
      return;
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
      if (!uid) throw new Error('Not authenticated');
      return createUserFlashcardDeck(uid, input);
    },
    [uid]
  );

  const deleteDeck = useCallback(
    async (deckId: string) => {
      if (!uid) throw new Error('Not authenticated');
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
