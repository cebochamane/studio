import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { indexLectureTranscript } from '@shared/search';
import { detectDocumentType } from '../../services/documentTypeDetector';

interface SourceRequest {
  id?: string;
  title: string;
  sourceType: 'note' | 'pdf' | 'docx' | 'txt' | 'url' | 'transcript' | 'audio';
  content?: string;
  url?: string;
  originalName?: string;
  mimeType?: string;
  transcript?: string;
  documentType?: string;
}

interface SourceRecord {
  id: string;
  userId: string;
  title: string;
  sourceType: string;
  content: string;
  url?: string;
  originalName?: string;
  mimeType?: string;
  transcript?: string;
  documentType?: string;
  createdAt: string;
  updatedAt: string;
}

const SOURCE_COLUMNS = `id, userId, title, sourceType, content, url, originalName, mimeType, transcript, documentType, createdAt, updatedAt`;

async function listSources(userId: string): Promise<SourceRecord[]> {
  return queryDb<SourceRecord>(
    `SELECT ${SOURCE_COLUMNS} FROM Sources WHERE userId = @userId ORDER BY updatedAt DESC`,
    { userId }
  );
}

async function saveSource(userId: string, body: SourceRequest): Promise<SourceRecord> {
  if (!body.title?.trim()) throw new ValidationError('Title is required');
  if (!body.sourceType) throw new ValidationError('sourceType is required');

  const now = new Date().toISOString();
  const id = body.id || uuidv4();
  const existing = await queryOneDb<SourceRecord>('SELECT id, documentType FROM Sources WHERE id = @id AND userId = @userId', { id, userId });

  const content = (body.content || body.transcript || '').trim();
  const transcript = (body.transcript || body.content || '').trim();
  // Respect an explicit documentType from the request; otherwise keep existing (on update) or leave null (on insert, will auto-detect below)
  const explicitType = body.documentType ?? null;

  if (existing) {
    await executeDb(
      `UPDATE Sources
       SET title = @title, sourceType = @sourceType, content = @content, url = @url, originalName = @originalName,
           mimeType = @mimeType, transcript = @transcript,
           documentType = COALESCE(@documentType, documentType),
           updatedAt = @updatedAt
       WHERE id = @id AND userId = @userId`,
      { id, userId, title: body.title.trim(), sourceType: body.sourceType, content, url: body.url || null,
        originalName: body.originalName || null, mimeType: body.mimeType || null, transcript,
        documentType: explicitType, updatedAt: now }
    );
  } else {
    await executeDb(
      `INSERT INTO Sources (id, userId, title, sourceType, content, url, originalName, mimeType, transcript, documentType, createdAt, updatedAt)
       VALUES (@id, @userId, @title, @sourceType, @content, @url, @originalName, @mimeType, @transcript, @documentType, @createdAt, @updatedAt)`,
      { id, userId, title: body.title.trim(), sourceType: body.sourceType, content, url: body.url || null,
        originalName: body.originalName || null, mimeType: body.mimeType || null, transcript,
        documentType: explicitType, createdAt: now, updatedAt: now }
    );
  }

  let saved = await queryOneDb<SourceRecord>(`SELECT ${SOURCE_COLUMNS} FROM Sources WHERE id = @id AND userId = @userId`, { id, userId });
  if (!saved) throw new ValidationError('Failed to save source');

  // Auto-detect document type if not already set and content is present
  if (!saved.documentType && saved.content) {
    const detected = detectDocumentType(saved.content);
    if (detected !== 'unknown') {
      await executeDb(
        'UPDATE Sources SET documentType = @documentType WHERE id = @id AND userId = @userId',
        { id, userId, documentType: detected }
      );
      saved = { ...saved, documentType: detected };
    }
  }

  try {
    if (saved.content) {
      await indexLectureTranscript({ lectureId: saved.id, userId, title: saved.title, transcript: saved.content, sourceType: saved.sourceType });
    }
  } catch {
    // Search indexing is best-effort
  }

  return saved;
}

async function deleteSource(userId: string, body: { id?: string }): Promise<void> {
  if (!body.id) throw new ValidationError('Source id is required');
  await executeDb('DELETE FROM Sources WHERE id = @id AND userId = @userId', { id: body.id, userId });
}

async function sourcesHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  Logger.info(context, `sources - ${request.method}`);
  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method === 'GET') {
      const sources = await listSources(userId);
      return { status: 200, jsonBody: { success: true, data: sources } };
    }

    const body = (await request.json()) as SourceRequest | { id?: string };

    if (request.method === 'POST') {
      const saved = await saveSource(userId, body as SourceRequest);
      return { status: 200, jsonBody: { success: true, data: saved } };
    }

    if (request.method === 'DELETE') {
      await deleteSource(userId, body as { id?: string });
      return { status: 200, jsonBody: { success: true, data: { message: 'Source deleted' } } };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    Logger.error(context, 'sources failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('sources', {
  methods: ['GET', 'POST', 'DELETE'],
  authLevel: 'anonymous',
  handler: sourcesHandler,
  route: 'sources'
});
