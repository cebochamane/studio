/**
 * Document Extractor
 *
 * Handles extraction of text and structure from documents using Azure Document Intelligence.
 * Supports PDF, DOCX, and image-based documents.
 */

import { apiPost } from '@/lib/api';
import type { DocumentIntelligenceResult } from '../types';

export interface ExtractionOptions {
  documentType?: string;
  pages?: string; // e.g. "1-5" or "1,3,5"
  locale?: string;
}

const EXTRACTION_ENDPOINT = 'documents/extract';

/**
 * Extract content from a document using Azure Document Intelligence.
 * The document must already be uploaded to blob storage.
 */
export async function extractDocument(
  blobUrl: string,
  options: ExtractionOptions = {}
): Promise<DocumentIntelligenceResult> {
  const response = await apiPost<DocumentIntelligenceResult>(EXTRACTION_ENDPOINT, {
    blobUrl,
    documentType: options.documentType || 'document',
    pages: options.pages,
    locale: options.locale || 'en-ZA',
  });

  if (!response.success || !response.data) {
    throw new Error(response.error || 'Document extraction failed');
  }

  return response.data;
}

/**
 * Extract text content from a PDF buffer (client-side preview).
 * For full extraction, the PDF should be uploaded and processed server-side.
 */
export async function extractTextFromBuffer(
  buffer: ArrayBuffer
): Promise<string> {
  // Use pdf.js or similar to extract text client-side for preview
  // Full extraction uses Azure Document Intelligence server-side
  throw new Error(
    'Client-side extraction not supported. Upload the document for server-side processing.'
  );
}

/**
 * Get extraction status for a document.
 */
export async function getExtractionStatus(
  documentId: string
): Promise<{
  status: string;
  progress?: number;
  error?: string;
}> {
  const response = await apiPost<{
    status: string;
    progress?: number;
    error?: string;
  }>(`${EXTRACTION_ENDPOINT}/status`, { documentId });

  if (!response.success || !response.data) {
    throw new Error(response.error || 'Failed to get extraction status');
  }

  return response.data;
}