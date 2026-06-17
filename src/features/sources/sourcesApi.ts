import { apiDelete, apiGet, apiPost } from '@/lib/api';

export type SourceType = 'note' | 'pdf' | 'docx' | 'txt' | 'url' | 'transcript' | 'audio';

export interface StudySource {
  id: string;
  title: string;
  sourceType: SourceType;
  content: string;
  url?: string;
  originalName?: string;
  mimeType?: string;
  transcript?: string;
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
  // Dynamic import to avoid bundling PDF.js if not needed
  const pdfjsLib = await import('pdfjs-dist');
  
  // Set up PDF.js worker - use CDN version
  pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
  let fullText = '';
  
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map((item: any) => item.str).join(' ');
    fullText += pageText + '\n\n';
  }
  
  return fullText;
}

/**
 * Get a formatted excerpt from content
 */
export function getExcerpt(content: string, maxLength: number = 200): string {
  if (content.length <= maxLength) return content;
  return content.substring(0, maxLength) + '...';
}
