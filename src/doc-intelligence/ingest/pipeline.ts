/**
 * Document Ingestion Pipeline
 *
 * Orchestrates the full document processing pipeline:
 * 1. Upload file to Blob Storage
 * 2. Extract content via Azure Document Intelligence
 * 3. Normalize into structured schema
 * 4. Store in database
 * 5. Generate AI study materials (optional)
 */

import { uploadFile } from '@/lib/storage';
import { extractDocument } from '../extract/extractor';
import { normalizeDocument } from '../normalize/normalizer';
import { saveDocument, updateDocumentStatus } from '../store/store';
import type { NormalizedDocument, DocumentType, DocumentIntelligenceResult } from '../types';

export interface PipelineOptions {
  documentType?: DocumentType;
  generateStudyMaterials?: boolean;
  onProgress?: (stage: string, progress: number) => void;
}

export interface PipelineResult {
  document: NormalizedDocument;
  stages: Array<{ name: string; duration: number; status: 'success' | 'failed'; error?: string }>;
}

/**
 * Run the full document ingestion pipeline.
 */
export async function runPipeline(
  file: File,
  userId: string,
  options: PipelineOptions = {}
): Promise<PipelineResult> {
  const stages: PipelineResult['stages'] = [];
  const startTime = Date.now();

  const reportProgress = (stage: string, progress: number) => {
    options.onProgress?.(stage, progress);
  };

  // Stage 1: Upload to Blob Storage
  reportProgress('uploading', 10);
  const uploadStart = Date.now();
  let blobUrl: string;
  try {
    blobUrl = await uploadFile(file, `documents/${userId}/${Date.now()}_${file.name}`);
    stages.push({
      name: 'upload',
      duration: Date.now() - uploadStart,
      status: 'success',
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Upload failed';
    stages.push({
      name: 'upload',
      duration: Date.now() - uploadStart,
      status: 'failed',
      error: errorMsg,
    });
    throw new Error(`Pipeline failed at upload stage: ${errorMsg}`);
  }

  // Stage 2: Extract via Document Intelligence
  reportProgress('extracting', 30);
  const extractStart = Date.now();
  let rawResult: DocumentIntelligenceResult;
  try {
    rawResult = await extractDocument(blobUrl, {
      documentType: options.documentType,
    });
    stages.push({
      name: 'extract',
      duration: Date.now() - extractStart,
      status: 'success',
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Extraction failed';
    stages.push({
      name: 'extract',
      duration: Date.now() - extractStart,
      status: 'failed',
      error: errorMsg,
    });
    throw new Error(`Pipeline failed at extract stage: ${errorMsg}`);
  }

  // Stage 3: Normalize
  reportProgress('normalizing', 60);
  const normalizeStart = Date.now();
  let normalizedDoc: NormalizedDocument;
  try {
    const documentId = `doc_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    normalizedDoc = normalizeDocument(rawResult, {
      userId,
      documentId,
      fileName: file.name,
      blobUrl,
      documentType: options.documentType,
    });
    stages.push({
      name: 'normalize',
      duration: Date.now() - normalizeStart,
      status: 'success',
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Normalization failed';
    stages.push({
      name: 'normalize',
      duration: Date.now() - normalizeStart,
      status: 'failed',
      error: errorMsg,
    });
    throw new Error(`Pipeline failed at normalize stage: ${errorMsg}`);
  }

  // Stage 4: Store in Database
  reportProgress('storing', 80);
  const storeStart = Date.now();
  try {
    await saveDocument(normalizedDoc);
    stages.push({
      name: 'store',
      duration: Date.now() - storeStart,
      status: 'success',
    });
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Storage failed';
    stages.push({
      name: 'store',
      duration: Date.now() - storeStart,
      status: 'failed',
      error: errorMsg,
    });
    throw new Error(`Pipeline failed at store stage: ${errorMsg}`);
  }

  // Stage 5: Generate AI Study Materials (optional)
  if (options.generateStudyMaterials) {
    reportProgress('generating', 90);
    const aiStart = Date.now();
    try {
      // Trigger AI generation asynchronously
      await generateStudyMaterialsAsync(normalizedDoc);
      stages.push({
        name: 'ai_generation',
        duration: Date.now() - aiStart,
        status: 'success',
      });
    } catch (error) {
      // AI generation failure is non-critical
      stages.push({
        name: 'ai_generation',
        duration: Date.now() - aiStart,
        status: 'failed',
        error: error instanceof Error ? error.message : 'AI generation failed',
      });
    }
  }

  reportProgress('complete', 100);

  return {
    document: normalizedDoc,
    stages,
  };
}

/**
 * Trigger asynchronous AI study material generation.
 * This would call the backend to generate flashcards, quizzes, etc.
 */
async function generateStudyMaterialsAsync(
  _doc: NormalizedDocument
): Promise<void> {
  // TODO: Implement async AI generation trigger
  // This should POST to the backend which will:
  // 1. Generate flashcards from document content
  // 2. Generate quiz questions
  // 3. Generate summary
  // 4. Store results in database
  console.log(`[Pipeline] AI generation triggered for document ${_doc.id}`);
}