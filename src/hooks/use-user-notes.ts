'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  createUserNote,
  deleteUserNote,
  subscribeToUserNotes,
  updateUserNote,
  type UpsertUserNoteInput,
  type UserNote,
} from '@/lib/firestore/notes';

export function useUserNotes(uid?: string) {
  const [notes, setNotes] = useState<UserNote[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setError(null);

    if (!uid) {
      setNotes([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    const unsubscribe = subscribeToUserNotes(
      uid,
      (nextNotes) => {
        setNotes(nextNotes);
        setLoading(false);
      },
      (err) => {
        setError(err);
        setLoading(false);
      }
    );

    return unsubscribe;
  }, [uid]);

  const hasNoteId = useCallback(
    (noteId: string) => {
      return notes.some((n) => n.id === noteId);
    },
    [notes]
  );

  const createNote = useCallback(
    async (input: UpsertUserNoteInput) => {
      if (!uid) throw new Error('Not authenticated');
      return createUserNote(uid, input);
    },
    [uid]
  );

  const updateNote = useCallback(
    async (noteId: string, patch: Partial<UpsertUserNoteInput>) => {
      if (!uid) throw new Error('Not authenticated');
      return updateUserNote(uid, noteId, patch);
    },
    [uid]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (!uid) throw new Error('Not authenticated');
      return deleteUserNote(uid, noteId);
    },
    [uid]
  );

  return {
    notes,
    loading,
    error,
    hasNoteId,
    createNote,
    updateNote,
    deleteNote,
  };
}
