import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError, NotFoundError } from '@shared/errors';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { indexLectureTranscript } from '@shared/search';

interface NoteRecord {
  id: string;
  userId: string;
  subject: string;
  title: string;
  content: string;
  tags: string;
  createdAt: string;
  updatedAt: string;
}

async function listNotes(userId: string): Promise<NoteRecord[]> {
  return queryDb<NoteRecord>(
    `SELECT id, userId, subject, title, content, tags, createdAt, updatedAt
     FROM Notes
     WHERE userId = @userId
     ORDER BY updatedAt DESC`,
    { userId }
  );
}

async function upsertNote(userId: string, body: any): Promise<NoteRecord> {
  const { id, subject, title, content, tags } = body;
  if (!subject || !title || !content) {
    throw new ValidationError('Missing required fields: subject, title, content');
  }

  const now = new Date().toISOString();
  const noteId = id || uuidv4();
  const tagJson = JSON.stringify(Array.isArray(tags) ? tags : []);

  const existing = await queryOneDb<NoteRecord>('SELECT id FROM Notes WHERE id = @id AND userId = @userId', {
    id: noteId,
    userId
  });

  if (existing) {
    await executeDb(
      `UPDATE Notes
       SET subject = @subject, title = @title, content = @content, tags = @tags, updatedAt = @updatedAt
       WHERE id = @id AND userId = @userId`,
      { id: noteId, userId, subject, title, content, tags: tagJson, updatedAt: now }
    );
  } else {
    await executeDb(
      `INSERT INTO Notes (id, userId, subject, title, content, tags, createdAt, updatedAt)
       VALUES (@id, @userId, @subject, @title, @content, @tags, @createdAt, @updatedAt)`,
      { id: noteId, userId, subject, title, content, tags: tagJson, createdAt: now, updatedAt: now }
    );
  }

  const saved = await queryOneDb<NoteRecord>('SELECT * FROM Notes WHERE id = @id AND userId = @userId', {
    id: noteId,
    userId
  });

  if (!saved) {
    throw new NotFoundError('Note not saved');
  }

  try {
    await indexLectureTranscript({
      lectureId: noteId,
      userId,
      title: saved.title,
      transcript: saved.content,
      sourceType: 'note'
    });
  } catch {
    // Allow notes to save even when search is not configured
  }

  return saved;
}

async function deleteNote(userId: string, body: any): Promise<void> {
  const { id } = body;
  if (!id) {
    throw new ValidationError('Missing note id');
  }

  await executeDb('DELETE FROM Notes WHERE id = @id AND userId = @userId', { id, userId });
}

async function notesHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, `notes - ${request.method}`);

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method === 'GET') {
      const notes = await listNotes(userId);
      const normalized = notes.map(n => ({
        ...n,
        tags: n.tags ? JSON.parse(n.tags) : []
      }));
      return { status: 200, jsonBody: { success: true, data: normalized } };
    }

    const body = await request.json();

    if (request.method === 'POST') {
      const saved = await upsertNote(userId, body);
      return {
        status: 200,
        jsonBody: {
          success: true,
          data: { ...saved, tags: saved.tags ? JSON.parse(saved.tags) : [] }
        }
      };
    }

    if (request.method === 'DELETE') {
      await deleteNote(userId, body);
      return { status: 200, jsonBody: { success: true, data: { message: 'Note deleted' } } };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    Logger.error(context, 'notes failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('notes', {
  methods: ['GET', 'POST', 'DELETE'],
  authLevel: 'anonymous',
  handler: notesHandler,
  route: 'notes'
});
