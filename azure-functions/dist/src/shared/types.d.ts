/**
 * Shared TypeScript interfaces and types
 */
export interface Lecture {
    id: number;
    title: string;
    course: string;
    userId: string;
    blobUrl: string;
    transcript?: string;
    summary?: string;
    keyConcepts?: string;
    flashcards?: string;
    createdAt: Date;
}
export interface LectureInput {
    title: string;
    course: string;
    userId: string;
    file: Buffer;
    contentType: string;
}
export interface QueueMessage {
    lectureId: number;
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
export interface ApiResponse<T> {
    success: boolean;
    data?: T;
    error?: string;
    details?: any;
}
export interface UserAuth {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
}
