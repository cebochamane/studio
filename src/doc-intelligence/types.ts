/**
 * Document Intelligence Types
 *
 * Normalized schema for documents processed through the pipeline:
 * PDF → Azure Document Intelligence → Structured JSON → Database
 */

/** Supported document types */
export type DocumentType = 
  | 'course_outline'
  | 'assessment_guide'
  | 'timetable'
  | 'study_guide'
  | 'lecture_notes'
  | 'exam_paper'
  | 'other';

/** Processing status for a document */
export type ProcessingStatus = 
  | 'pending'
  | 'extracting'
  | 'analyzing'
  | 'completed'
  | 'failed';

/** A normalized document after extraction */
export interface NormalizedDocument {
  id: string;
  userId: string;
  documentType: DocumentType;
  fileName: string;
  blobUrl: string;
  status: ProcessingStatus;
  
  // Extracted metadata
  title: string;
  subject?: string;
  courseCode?: string;
  year?: number;
  term?: string;
  institution?: string;
  pageCount?: number;
  
  // Extracted content
  sections: DocumentSection[];
  keyConcepts: string[];
  summary?: string;
  
  // Assessment-specific fields
  assessments?: AssessmentInfo[];
  weighting?: GradeWeighting[];
  
  // Timetable-specific fields
  events?: TimetableEvent[];
  
  // Timestamps
  createdAt: string;
  updatedAt: string;
}

/** A section within a document */
export interface DocumentSection {
  id: string;
  title: string;
  content: string;
  pageNumber?: number;
  sectionType?: 'introduction' | 'body' | 'conclusion' | 'reference' | 'appendix';
  subsections?: DocumentSection[];
}

/** Assessment information extracted from course outlines */
export interface AssessmentInfo {
  name: string;
  type: 'test' | 'exam' | 'assignment' | 'project' | 'quiz' | 'practical' | 'other';
  weight: number; // percentage
  date?: string;
  description?: string;
  topics?: string[];
}

/** Grade weighting extracted from assessment guides */
export interface GradeWeighting {
  component: string;
  weight: number; // percentage
  description?: string;
}

/** Timetable event */
export interface TimetableEvent {
  subject: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  location?: string;
  lecturer?: string;
  type: 'lecture' | 'tutorial' | 'lab' | 'workshop' | 'other';
}

/** Raw output from Azure Document Intelligence */
export interface DocumentIntelligenceResult {
  pages: Array<{
    pageNumber: number;
    content: string;
    tables?: Array<{
      rowCount: number;
      columnCount: number;
      cells: Array<{
        rowIndex: number;
        columnIndex: number;
        content: string;
      }>;
    }>;
  }>;
  content: string;
  keyValuePairs?: Record<string, string>;
  entities?: Array<{
    category: string;
    value: string;
    confidence: number;
  }>;
}