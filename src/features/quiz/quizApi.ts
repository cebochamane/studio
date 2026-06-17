// Quiz API — frontend API layer for AI-generated quizzes

import { apiGet, apiPost } from '@/lib/api';

export interface GeneratedQuiz {
  id: string;
  userId: string;
  courseId: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: string;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'exam';
  topic: string | null;
  sourceReference: string | null;
  completed: boolean;
  createdAt: string;
}

export interface CourseRecommendation {
  weakTopics: string[];
  recommendedActions: Array<{
    type: 'flashcard' | 'quiz' | 'mock_exam' | 'podcast';
    topic: string;
    narrative: string;
  }>;
}

export async function generateQuiz(
  courseId: string,
  options?: { questionCount?: number; difficulty?: string; weakTopics?: string[] }
): Promise<{ questionsGenerated: number; questions: GeneratedQuiz[] }> {
  const res = await apiPost<{ questionsGenerated: number; questions: GeneratedQuiz[] }>(
    'quiz/generate',
    { courseId, ...options }
  );
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to generate quiz');
  return res.data;
}

export async function listQuizzes(courseId?: string): Promise<GeneratedQuiz[]> {
  const params = courseId ? `?courseId=${courseId}` : '';
  const res = await apiGet<GeneratedQuiz[]>(`quiz${params}`);
  return res.success && res.data ? res.data : [];
}

export async function getQuiz(quizId: string): Promise<GeneratedQuiz | null> {
  const res = await apiGet<GeneratedQuiz>(`quiz/${quizId}`);
  return res.success && res.data ? res.data : null;
}

export async function completeQuiz(
  quizId: string,
  score?: { correct: number; total: number }
): Promise<{ success: boolean }> {
  const res = await apiPost<{ success: boolean }>(`quiz/${quizId}/complete`, { score });
  if (!res.success) throw new Error(res.error || 'Failed to complete quiz');
  return { success: true };
}

export async function getCourseRecommendations(courseId: string): Promise<CourseRecommendation | null> {
  const res = await apiGet<CourseRecommendation>(`grades/courses/${courseId}/recommendations`);
  return res.success && res.data ? res.data : null;
}
