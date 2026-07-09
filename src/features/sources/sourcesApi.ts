import { apiDelete, apiGet, apiPost } from '@/lib/api';

export type SourceType = 'note' | 'pdf' | 'docx' | 'txt' | 'url' | 'transcript' | 'audio';

export type DocumentType =
  | 'caps_document'
  | 'learning_programme'
  | 'course_outline'
  | 'lecture_slides'
  | 'study_notes'
  | 'textbook_chapter'
  | 'past_exam_paper'
  | 'study_guide'
  | 'unknown';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  caps_document:      'CAPS Document',
  learning_programme: 'Learning Programme / Year Plan',
  course_outline:     'Course Outline',
  lecture_slides:     'Lecture Slides',
  study_notes:        'Study Notes',
  textbook_chapter:   'Textbook Chapter',
  past_exam_paper:    'Past Exam Paper',
  study_guide:        'Study Guide',
  unknown:            'Unknown',
};

export const ALL_DOCUMENT_TYPES: DocumentType[] = [
  'caps_document', 'learning_programme', 'course_outline', 'lecture_slides',
  'study_notes', 'textbook_chapter', 'past_exam_paper', 'study_guide',
];

export interface StudySource {
  id: string;
  title: string;
  sourceType: SourceType;
  content: string;
  url?: string;
  originalName?: string;
  mimeType?: string;
  transcript?: string;
  documentType?: DocumentType;
  createdAt: string;
  updatedAt: string;
}

export interface SearchResult {
  id: string;
  userId: string;
  title: string;
  sourceType: SourceType;
  content: string;
  url?: string;
  score: number;
  excerpt: string;
}

export async function listSources(): Promise<StudySource[]> {
  const res = await apiGet<StudySource[]>('sources');
  return res.success && res.data ? res.data : [];
}

export async function saveSource(source: Partial<StudySource> & { title: string; sourceType: SourceType }): Promise<StudySource> {
  const res = await apiPost<StudySource>('sources', source);
  if (!res.success || !res.data) {
    throw new Error(res.error || 'Failed to save source');
  }
  return res.data;
}

export async function deleteSource(id: string): Promise<void> {
  await apiDelete('sources', { id });
}

export async function updateDocumentType(source: StudySource, documentType: DocumentType): Promise<StudySource> {
  return saveSource({ ...source, documentType });
}

/**
 * Search for sources relevant to a query
 */
export async function searchSources(query: string, limit: number = 5): Promise<SearchResult[]> {
  const res = await apiGet<SearchResult[]>(`sources/search?q=${encodeURIComponent(query)}&limit=${limit}`);
  return res.success && res.data ? res.data : [];
}

/**
 * Extract text from a PDF file (browser-side with PDF.js)
 */
export async function extractPdfText(file: File): Promise<string> {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
    'pdfjs-dist/build/pdf.worker.min.mjs',
    import.meta.url,
  ).href;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let fullText = '';

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Group text items by Y position to reconstruct lines.
    // PDF coordinates are bottom-up so we sort descending.
    const lineMap = new Map<number, string[]>();
    for (const item of textContent.items as any[]) {
      if (!item.str?.trim()) continue;
      const y = Math.round(item.transform[5]);
      if (!lineMap.has(y)) lineMap.set(y, []);
      lineMap.get(y)!.push(item.str);
    }

    const sorted = [...lineMap.keys()].sort((a, b) => b - a);
    const pageLines = sorted.map(y => lineMap.get(y)!.join(' ').trim()).filter(Boolean);
    fullText += pageLines.join('\n') + '\n\n';
  }

  return fullText;
}

export async function extractDocxText(file: File): Promise<string> {
  const mammoth = await import('mammoth');
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer });
  if (!result.value?.trim()) throw new Error('No text found in document');
  return result.value;
}

/**
 * Get a formatted excerpt from content
 */
export function getExcerpt(content: string, maxLength: number = 200): string {
  if (content.length <= maxLength) return content;
  return content.substring(0, maxLength) + '...';
}
