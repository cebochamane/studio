/**
 * Document Store
 *
 * Manages document persistence in the database after extraction and normalization.
 * Documents are stored in the `ProcessedDocuments` table.
 */

import { apiGet, apiPost, apiDelete } from '@/lib/api';
import type { NormalizedDocument, DocumentType, ProcessingStatus } from '../types';

const DOCUMENTS_ENDPOINT = 'documents';

export interface DocumentListOptions {
  documentType?: DocumentType;
  status?: ProcessingStatus;
  limit?: number;
  offset?: number;
}

/**
 * Save a normalized document to the database.
 */
export async function saveDocument(doc: NormalizedDocument): Promise<NormalizedDocument> {
  const response = await apiPost<NormalizedDocument>(`${DOCUMENTS_ENDPOINT}/save`, {
    document: doc,
  });

  if (!response.success || !response.data) {
    throw new Error(response.error || 'Failed to save document');
  }

  return response.data;
}

/**
 * Get a document by ID.
 */
export async function getDocument(documentId: string): Promise<NormalizedDocument | null> {
  const response = await apiGet<NormalizedDocument>(`${DOCUMENTS_ENDPOINT}/${documentId}`);

  if (!response.success) {
    return null;
  }

  return response.data || null;
}

/**
 * List documents for the current user, with optional filters.
 */
export async function listDocuments(
  options: DocumentListOptions = {}
): Promise<NormalizedDocument[]> {
  const params = new URLSearchParams();
  if (options.documentType) params.set('type', options.documentType);
  if (options.status) params.set('status', options.status);
  if (options.limit) params.set('limit', String(options.limit));
  if (options.offset) params.set('offset', String(options.offset));

  const query = params.toString();
  const endpoint = `${DOCUMENTS_ENDPOINT}${query ? `?${query}` : ''}`;

  const response = await apiGet<NormalizedDocument[]>(endpoint);

  if (!response.success || !response.data) {
    return [];
  }

  return response.data;
}

/**
 * Delete a document.
 */
export async function deleteDocument(documentId: string): Promise<void> {
  const response = await apiDelete<{ success: boolean }>(`${DOCUMENTS_ENDPOINT}/${documentId}`, {});

  if (!response.success) {
    throw new Error(response.error || 'Failed to delete document');
  }
}

/**
 * Update document processing status.
 */
export async function updateDocumentStatus(
  documentId: string,
  status: ProcessingStatus,
  error?: string
): Promise<void> {
  const response = await apiPost<{ success: boolean }>(`${DOCUMENTS_ENDPOINT}/${documentId}/status`, {
    status,
    error,
  });

  if (!response.success) {
    throw new Error(response.error || 'Failed to update document status');
  }
}

/**
 * Upload a PDF document for processing through the entire pipeline:
 * Upload → Extract → Normalize → Store
 */
export async function uploadAndProcessDocument(
  file: File,
  documentType?: DocumentType
): Promise<{ documentId: string; status: string }> {
  const formData = new FormData();
  formData.append('file', file);
  if (documentType) {
    formData.append('documentType', documentType);
  }

  // Use raw fetch for multipart upload
  const token = sessionStorage.getItem('uhambo_token');
  const baseUrl = import.meta.env.VITE_API_BASE_URL || '';

  const response = await fetch(`${baseUrl}/${DOCUMENTS_ENDPOINT}/upload`, {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(error.error || 'Upload failed');
  }

  return response.json();
}