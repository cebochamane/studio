import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError } from '@shared/errors';
import { queryDb } from '@shared/db';

interface ConversationItem {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

async function chatConversationsHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'chatConversations - Request started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    const conversations = await queryDb<ConversationItem>(
      `SELECT id, title, createdAt, updatedAt
       FROM Conversations
       WHERE userId = @userId
       ORDER BY updatedAt DESC`,
      { userId }
    );

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: conversations
      }
    };
  } catch (error) {
    Logger.error(context, 'chatConversations failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('chatConversations', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: chatConversationsHandler,
  route: 'chat/conversations'
});
