import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { queryDb } from '@shared/db';

interface MessageItem {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: string;
  createdAt: string;
}

async function chatMessagesHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'chatMessages - Request started');

  try {
    authenticateRequest(request);
    const conversationId = request.query.get('conversationId');

    if (!conversationId) {
      throw new ValidationError('Missing conversationId');
    }

    const messages = await queryDb<MessageItem>(
      `SELECT id, conversationId, role, content, sources, createdAt
       FROM Messages
       WHERE conversationId = @conversationId
       ORDER BY createdAt ASC`,
      { conversationId }
    );

    const normalized = messages.map(m => ({
      ...m,
      sources: m.sources ? JSON.parse(m.sources) : []
    }));

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: normalized
      }
    };
  } catch (error) {
    Logger.error(context, 'chatMessages failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('chatMessages', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: chatMessagesHandler,
  route: 'chat/messages'
});
