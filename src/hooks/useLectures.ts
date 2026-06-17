import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { apiDelete, apiGet, apiPost } from '@/lib/api';

export interface Lecture {
  id: string;
  userId: string;
  title: string;
  course: string;
  dateRecorded: string;
  audioBlobUrl: string;
  transcript: string;
  duration: number;
  summary?: string;
}

export const useLectures = () => {
  const { user } = useAuth();
  const [lectures, setLectures] = useState<Lecture[]>([]);

  useEffect(() => {
    const load = async () => {
      if (!user) {
        setLectures([]);
        return;
      }
      const res = await apiGet<Array<{ id: string; title: string; course: string; userId: string; blobUrl: string; transcript?: string; summary?: string; createdAt: string }>>('getLectures');
      if (!res.success || !res.data) return;
      const mapped = res.data.map(l => ({
        id: l.id,
        userId: l.userId,
        title: l.title,
        course: l.course,
        dateRecorded: l.createdAt,
        audioBlobUrl: l.blobUrl,
        transcript: l.transcript || '',
        duration: 0,
        summary: l.summary
      }));
      setLectures(mapped);
    };
    void load();
  }, [user]);

  const addLecture = useCallback(async (lecture: { title: string; course: string; fileBase64: string }) => {
    if (!user) return;
    const res = await apiPost<{ lectureId: string; blobUrl: string }>('uploadLecture', {
      title: lecture.title,
      course: lecture.course,
      file: lecture.fileBase64
    });
    if (!res.success || !res.data) return;
    const created: Lecture = {
      id: res.data.lectureId,
      userId: user.id,
      title: lecture.title,
      course: lecture.course,
      dateRecorded: new Date().toISOString(),
      audioBlobUrl: res.data.blobUrl,
      transcript: '',
      duration: 0
    };
    setLectures(prev => [created, ...prev]);
    return created;
  }, [user]);

  const deleteLecture = useCallback(async (id: string) => {
    await apiDelete('deleteLecture', { lectureId: id });
    setLectures(prev => prev.filter(l => l.id !== id));
  }, []);

  return { lectures, addLecture, deleteLecture };
};
