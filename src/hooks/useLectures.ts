import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export interface Lecture {
  id: string;
  userId: string;
  title: string;
  course: string;
  dateRecorded: string;
  audioBlobUrl: string;
  transcript: string;
  duration: number;
}

const STORAGE_KEY = 'uhambo_lectures';

export const useLectures = () => {
  const { user } = useAuth();
  const [lectures, setLectures] = useState<Lecture[]>([]);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const all: Lecture[] = JSON.parse(stored);
      setLectures(all.filter(l => l.userId === user?.id));
    }
  }, [user?.id]);

  const save = (updated: Lecture[]) => {
    const stored = localStorage.getItem(STORAGE_KEY);
    const all: Lecture[] = stored ? JSON.parse(stored) : [];
    const others = all.filter(l => l.userId !== user?.id);
    const merged = [...others, ...updated];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
    setLectures(updated);
  };

  const addLecture = useCallback((lecture: Omit<Lecture, 'id' | 'userId'>) => {
    if (!user) return;
    const newLecture: Lecture = {
      ...lecture,
      id: crypto.randomUUID(),
      userId: user.id,
    };
    const updated = [newLecture, ...lectures];
    save(updated);
    return newLecture;
  }, [user, lectures]);

  const deleteLecture = useCallback((id: string) => {
    const updated = lectures.filter(l => l.id !== id);
    save(updated);
  }, [lectures, user]);

  return { lectures, addLecture, deleteLecture };
};
