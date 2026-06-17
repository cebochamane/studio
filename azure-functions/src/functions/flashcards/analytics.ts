import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { getLeitnerAnalytics, getDueCardsByBox } from './leitner';

export async function flashcardsAnalyticsHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, `flashcards/analytics - ${request.method}`);

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method === 'GET') {
      const deckId = request.query.get('deckId') || undefined;
      const analytics = await getLeitnerAnalytics(userId, deckId);
      
      return { 
        status: 200, 
        jsonBody: { 
          success: true, 
          data: analytics 
        } 
      };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    Logger.error(context, 'flashcards analytics failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

export async function flashcardsDueByBoxHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, `flashcards/due-by-box - ${request.method}`);

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method === 'GET') {
      const dueByBox = await getDueCardsByBox(userId);
      
      return { 
        status: 200, 
        jsonBody: { 
          success: true, 
          data: dueByBox 
        } 
      };
    }

    throw new ValidationError('Unsupported method');
  } catch (error) {
    Logger.error(context, 'flashcards due-by-box failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

// Register routes
app.http('flashcardsAnalytics', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: flashcardsAnalyticsHandler,
  route: 'flashcards/analytics'
});

app.http('flashcardsDueByBox', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: flashcardsDueByBoxHandler,
  route: 'flashcards/due-by-box'
});
