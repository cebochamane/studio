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

const DEMO_NOTES_STORAGE_KEY = 'uhambo.demo.notes.v1';

function loadDemoNotes(): UserNote[] {
  if (typeof window === 'undefined') return [];

  try {
    const raw = window.localStorage.getItem(DEMO_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<Record<string, unknown>>;
    if (!Array.isArray(parsed)) return [];

    return parsed.map((n) => ({
      id: String(n.id ?? ''),
      title: String(n.title ?? ''),
      content: String(n.content ?? ''),
      subject: String(n.subject ?? 'General'),
      grade: typeof n.grade === 'number' ? n.grade : 10,
      tags: Array.isArray(n.tags) ? (n.tags as string[]) : [],
      createdAt: new Date(String(n.createdAt ?? new Date().toISOString())),
      updatedAt: new Date(String(n.updatedAt ?? new Date().toISOString())),
      isFavorite: Boolean(n.isFavorite),
    }));
  } catch {
    return [];
  }
}

function saveDemoNotes(notes: UserNote[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(
    DEMO_NOTES_STORAGE_KEY,
    JSON.stringify(
      notes.map((n) => ({
        ...n,
        createdAt: n.createdAt.toISOString(),
        updatedAt: n.updatedAt.toISOString(),
      }))
    )
  );
}

function ensureSeededDemoNotes(): UserNote[] {
  const existing = loadDemoNotes();
  if (existing.length > 0) return existing;

  const now = new Date();
  const seed: UserNote[] = [
    {
      id: `demo-note-${now.getTime()}`,
      title: 'Demo Note: Photosynthesis',
      content:
        'Photosynthesis is the process plants use to convert light energy into chemical energy. Key parts: chlorophyll, chloroplasts, CO2 + H2O -> glucose + O2.',
      subject: 'Biology',
      grade: 10,
      tags: ['demo', 'biology'],
      createdAt: now,
      updatedAt: now,
      isFavorite: true,
    },
    {
      id: `demo-note-${now.getTime() + 1}`,
      title: 'Demo Note: Quadratic Formula',
      content:
        'For ax^2 + bx + c = 0, solutions are x = (-b ± √(b^2 - 4ac)) / (2a). Discriminant tells number of real roots.',
      subject: 'Math',
      grade: 10,
      tags: ['demo', 'math'],
      createdAt: now,
      updatedAt: now,
      isFavorite: false,
    },
  ];

  saveDemoNotes(seed);
  return seed;
}

export function useUserNotes(uid?: string) {
  const [notes, setNotes] = useState<UserNote[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    setError(null);

    if (!uid) {
      setLoading(true);
      const seeded = ensureSeededDemoNotes();
      setNotes(seeded.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
      setLoading(false);

      const onStorage = (e: StorageEvent) => {
        if (e.key !== DEMO_NOTES_STORAGE_KEY) return;
        const next = loadDemoNotes();
        setNotes(next.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
      };

      window.addEventListener('storage', onStorage);
      return () => window.removeEventListener('storage', onStorage);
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
      if (!uid) {
        const now = new Date();
        const next: UserNote = {
          id: `demo-note-${now.getTime()}-${Math.random().toString(16).slice(2)}`,
          ...input,
          createdAt: now,
          updatedAt: now,
        };

        const current = loadDemoNotes();
        const updated = [next, ...current];
        saveDemoNotes(updated);
        setNotes(updated.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
        return next.id;
      }

      return createUserNote(uid, input);
    },
    [uid]
  );

  const updateNote = useCallback(
    async (noteId: string, patch: Partial<UpsertUserNoteInput>) => {
      if (!uid) {
        const current = loadDemoNotes();
        const now = new Date();
        const updated = current.map((n) =>
          n.id === noteId
            ? {
                ...n,
                ...patch,
                updatedAt: now,
              }
            : n
        );
        saveDemoNotes(updated);
        setNotes(updated.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
        return;
      }

      return updateUserNote(uid, noteId, patch);
    },
    [uid]
  );

  const deleteNote = useCallback(
    async (noteId: string) => {
      if (!uid) {
        const current = loadDemoNotes();
        const updated = current.filter((n) => n.id !== noteId);
        saveDemoNotes(updated);
        setNotes(updated.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime()));
        return;
      }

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
