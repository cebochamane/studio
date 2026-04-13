/**
 * Uhambo Platform - Shared TypeScript Types
 * Central type definitions for all Azure Functions
 */

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  school?: string;
  gradeLevel?: number;
  dateOfBirth?: Date;
  profilePictureUrl?: string;
  b2cObjectId?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Lecture {
  id: string;
  title: string;
  course: string;
  userId: string;
  blobUrl: string;
  transcript?: string;
  summary?: string;
  keyConcepts?: string; // JSON array stored as string
  flashcards?: string; // JSON array stored as string
  createdAt: Date;
  updatedAt: Date;
}

export interface Flashcard {
  question: string;
  answer: string;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface LectureMetadata {
  lectureId: string;
  blobUrl: string;
  userId: string;
  title: string;
  course: string;
}

export interface QueueMessage {
  lectureId: string;
  blobUrl: string;
  userId?: string;
  title?: string;
  course?: string;
}

export interface TranscriptionResult {
  transcript: string;
  duration: number;
}

export interface StudyMaterials {
  summary: string;
  keyConcepts: string[];
  flashcards: Flashcard[];
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface DbQueryOptions {
  timeout?: number;
  maxRetries?: number;
}
