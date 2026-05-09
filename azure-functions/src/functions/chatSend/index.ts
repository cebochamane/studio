import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { generateChatResponse } from '@shared/ai';
import { searchLectureChunks } from '@shared/search';
import { ChatSource } from '@shared/types';

interface ChatSendRequest {
  message: string;
  conversationId?: string;
  lectureId?: string;
}

interface ConversationRecord {
  id: string;
  userId: string;
  title: string;
}

interface MessageRecord {
  role: 'user' | 'assistant';
  content: string;
}

async function ensureConversation(userId: string, message: string, conversationId?: string): Promise<string> {
  if (conversationId) {
    const existing = await queryOneDb<ConversationRecord>(
      'SELECT id, userId, title FROM Conversations WHERE id = @id',
      { id: conversationId }
    );
    if (existing && existing.userId === userId) {
      return existing.id;
    }
  }

  const newId = uuidv4();
  const now = new Date().toISOString();
  const title = message.slice(0, 60);
  await executeDb(
    `INSERT INTO Conversations (id, userId, title, createdAt, updatedAt)
     VALUES (@id, @userId, @title, @createdAt, @updatedAt)`,
    { id: newId, userId, title, createdAt: now, updatedAt: now }
  );
  return newId;
}

async function getRecentMessages(conversationId: string): Promise<MessageRecord[]> {
  const rows = await queryDb<MessageRecord>(
    `SELECT TOP 10 role, content
     FROM Messages
     WHERE conversationId = @conversationId
     ORDER BY createdAt DESC`,
    { conversationId }
  );

  return rows.reverse();
}

async function saveMessage(params: {
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
}): Promise<void> {
  const now = new Date().toISOString();
  await executeDb(
    `INSERT INTO Messages (id, conversationId, role, content, sources, createdAt)
     VALUES (@id, @conversationId, @role, @content, @sources, @createdAt)`,
    {
      id: uuidv4(),
      conversationId: params.conversationId,
      role: params.role,
      content: params.content,
      sources: params.sources ? JSON.stringify(params.sources) : null,
      createdAt: now
    }
  );

  await executeDb(
    'UPDATE Conversations SET updatedAt = @updatedAt WHERE id = @id',
    { id: params.conversationId, updatedAt: now }
  );
}

async function chatSendHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'chatSend - Request started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    const body = (await request.json()) as ChatSendRequest;
    const { message, lectureId } = body;

    if (!message?.trim()) {
      throw new ValidationError('Message is required');
    }

    const conversationId = await ensureConversation(userId, message, body.conversationId);

    await saveMessage({
      conversationId,
      role: 'user',
      content: message
    });

    const recent = await getRecentMessages(conversationId);
    let sources: ChatSource[] = [];
    try {
      sources = await searchLectureChunks({ query: message, userId, topK: 5, lectureId });
    } catch (err) {
      Logger.warn(context, `Search unavailable: ${err instanceof Error ? err.message : 'unknown error'}`);
      sources = [];
    }

    const sourceBlock = sources.length
      ? sources
          .map((s, idx) => `Source ${idx + 1}: ${s.title}\nExcerpt: ${s.excerpt}`)
          .join('\n\n')
      : 'No sources found.';

    const systemPrompt = `You are an academic study assistant. Answer clearly, cite sources when used, and keep it concise. If sources are missing, say you could not find supporting materials.`;
    const userPrompt = `Student question:\n${message}\n\nSources:\n${sourceBlock}`;

    const aiResponse = await generateChatResponse({
      messages: [
        { role: 'system', content: systemPrompt },
        ...recent.map(msg => ({ role: msg.role, content: msg.content })),
        { role: 'user', content: userPrompt }
      ]
    }).catch(() => 'I could not generate a response right now. Please try again.');

    await saveMessage({
      conversationId,
      role: 'assistant',
      content: aiResponse,
      sources
    });

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          conversationId,
          message: aiResponse,
          sources
        }
      }
    };
  } catch (error) {
    Logger.error(context, 'chatSend failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('chatSend', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: chatSendHandler,
  route: 'chat/send'
});
