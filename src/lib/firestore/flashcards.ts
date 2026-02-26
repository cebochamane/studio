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
  type DocumentData,
  type QuerySnapshot,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';

import { db } from '@/lib/firebase';

export type Flashcard = {
  id: string;
  question: string;
  answer: string;
};

export type UserFlashcardDeck = {
  id: string;
  title: string;
  sourceNoteId?: string;
  cards: Flashcard[];
  createdAt: Date;
  updatedAt: Date;
};

export type CreateUserFlashcardDeckInput = {
  title: string;
  sourceNoteId?: string;
  cards: Omit<Flashcard, 'id'>[];
};

type FirestoreDeck = {
  title: string;
  sourceNoteId?: string;
  cards: { question: string; answer: string }[];
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
};

function decksCollection(uid: string) {
  return collection(db, 'users', uid, 'flashcardDecks');
}

function deckDoc(uid: string, deckId: string) {
  return doc(db, 'users', uid, 'flashcardDecks', deckId);
}

function timestampToDate(ts: Timestamp | null | undefined): Date {
  if (!ts) return new Date(0);
  return ts.toDate();
}

function snapshotToDecks(snapshot: QuerySnapshot<DocumentData>): UserFlashcardDeck[] {
  return snapshot.docs.map((d) => {
    const data = d.data() as Partial<FirestoreDeck>;

    const cards = Array.isArray(data.cards)
      ? data.cards.map((c, i) => ({
          id: `card-${d.id}-${i}`,
          question: c.question ?? '',
          answer: c.answer ?? '',
        }))
      : [];

    return {
      id: d.id,
      title: data.title ?? '',
      sourceNoteId: data.sourceNoteId,
      cards,
      createdAt: timestampToDate(data.createdAt as Timestamp | null | undefined),
      updatedAt: timestampToDate(data.updatedAt as Timestamp | null | undefined),
    };
  });
}

export function subscribeToUserFlashcardDecks(
  uid: string,
  onDecks: (decks: UserFlashcardDeck[]) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  const q = query(decksCollection(uid), orderBy('updatedAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      onDecks(snapshotToDecks(snapshot));
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export async function createUserFlashcardDeck(
  uid: string,
  input: CreateUserFlashcardDeckInput
): Promise<string> {
  const ref = await addDoc(decksCollection(uid), {
    title: input.title,
    sourceNoteId: input.sourceNoteId,
    cards: input.cards,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return ref.id;
}

export async function updateUserFlashcardDeck(
  uid: string,
  deckId: string,
  patch: Partial<Omit<CreateUserFlashcardDeckInput, 'cards'> & { cards: { question: string; answer: string }[] }>
): Promise<void> {
  await setDoc(
    deckDoc(uid, deckId),
    {
      ...patch,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function deleteUserFlashcardDeck(uid: string, deckId: string): Promise<void> {
  await deleteDoc(deckDoc(uid, deckId));
}
