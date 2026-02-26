import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
  type DocumentData,
  type QuerySnapshot,
  type Timestamp,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';

export type UserNote = {
  id: string;
  title: string;
  content: string;
  subject: string;
  grade: number;
  tags: string[];
  createdAt: Date;
  updatedAt: Date;
  isFavorite: boolean;
};

export type UpsertUserNoteInput = Omit<UserNote, 'id' | 'createdAt' | 'updatedAt'>;

type FirestoreNote = {
  title: string;
  content: string;
  subject: string;
  grade: number;
  tags: string[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
  isFavorite: boolean;
};

function notesCollection(uid: string) {
  return collection(db, 'users', uid, 'notes');
}

function noteDoc(uid: string, noteId: string) {
  return doc(db, 'users', uid, 'notes', noteId);
}

function timestampToDate(ts: Timestamp | null | undefined): Date {
  if (!ts) return new Date(0);
  return ts.toDate();
}

function snapshotToNotes(snapshot: QuerySnapshot<DocumentData>): UserNote[] {
  return snapshot.docs.map((d) => {
    const data = d.data() as Partial<FirestoreNote>;

    return {
      id: d.id,
      title: data.title ?? '',
      content: data.content ?? '',
      subject: data.subject ?? 'General',
      grade: typeof data.grade === 'number' ? data.grade : 10,
      tags: Array.isArray(data.tags) ? (data.tags as string[]) : [],
      createdAt: timestampToDate(data.createdAt as Timestamp | null | undefined),
      updatedAt: timestampToDate(data.updatedAt as Timestamp | null | undefined),
      isFavorite: Boolean(data.isFavorite),
    };
  });
}

export function subscribeToUserNotes(
  uid: string,
  onNotes: (notes: UserNote[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const q = query(notesCollection(uid), orderBy('updatedAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      onNotes(snapshotToNotes(snapshot));
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function createUserNote(uid: string, input: UpsertUserNoteInput): Promise<string> {
  const ref = await addDoc(notesCollection(uid), {
    ...input,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateUserNote(
  uid: string,
  noteId: string,
  patch: Partial<UpsertUserNoteInput>
): Promise<void> {
  await setDoc(
    noteDoc(uid, noteId),
    {
      ...patch,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function deleteUserNote(uid: string, noteId: string): Promise<void> {
  await deleteDoc(noteDoc(uid, noteId));
}
