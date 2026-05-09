export type NoteTag = 'exam' | 'lecture' | 'summary';

export interface Note {
  id: string;
  subject: string;
  title: string;
  content: string;
  tags: NoteTag[];
  createdAt: string;
  updatedAt: string;
}
import { apiDelete, apiGet, apiPost } from '@/lib/api';

export async function listNotes(): Promise<Note[]> {
  const res = await apiGet<Note[]>('notes');
  if (!res.success || !res.data) return [];
  return res.data.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function listSubjects(): Promise<string[]> {
  const notes = await listNotes();
  const subjects = new Set(notes.map(n => n.subject.trim()).filter(Boolean));
  return Array.from(subjects).sort((a, b) => a.localeCompare(b));
}

export async function getNote(id: string): Promise<Note | undefined> {
  const notes = await listNotes();
  return notes.find(n => n.id === id);
}

export async function upsertNote(input: Omit<Note, 'createdAt' | 'updatedAt'> & Partial<Pick<Note, 'createdAt' | 'updatedAt'>>): Promise<Note> {
  const res = await apiPost<Note>('notes', {
    id: input.id,
    subject: input.subject.trim(),
    title: input.title.trim(),
    content: input.content,
    tags: input.tags ?? []
  });
  if (!res.success || !res.data) {
    throw new Error(res.error || 'Failed to save note');
  }
  return res.data;
}

export async function deleteNote(id: string) {
  await apiDelete('notes', { id });
}
