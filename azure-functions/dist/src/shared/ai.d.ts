/**
 * AI utilities for generating study materials
 */
import { StudyMaterial } from './types';
export declare function generateStudyMaterials(transcript: string): Promise<StudyMaterial>;
export declare function generateSummary(transcript: string): Promise<string>;
export declare function generateKeyConcepts(transcript: string): Promise<string[]>;
export declare function generateFlashcards(transcript: string): Promise<Array<{
    question: string;
    answer: string;
}>>;
