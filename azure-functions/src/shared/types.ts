/**
 * Shared TypeScript interfaces and types
 */

export interface Lecture {
  id: string;
  title: string;
  course: string;
  userId: string;
  blobUrl: string;
  processingStatus?: 'pending' | 'processing' | 'completed' | 'failed';
  processingError?: string | null;
  transcript?: string;
  summary?: string;
  keyConcepts?: string;
  flashcards?: string;
  processedAt?: Date | null;
  createdAt: Date;
  updatedAt?: Date;
}

export interface LectureInput {
  title: string;
  course: string;
  userId: string;
  file: Buffer;
  contentType: string;
}

export interface QueueMessage {
  lectureId: string;
  blobUrl: string;
}

export interface StudyMaterial {
  summary: string;
  keyConcepts: string[];
  flashcards: Array<{
    question: string;
    answer: string;
  }>;
}

export interface ChatSource {
  lectureId: string;
  title: string;
  excerpt: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  details?: unknown;
}

export interface UserAuth {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}
