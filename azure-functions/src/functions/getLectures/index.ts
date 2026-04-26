import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { queryDb } from '@shared/db';
import { Logger, handleError, NotFoundError } from '@shared/errors';
import { Lecture } from '@shared/types';

/**
 * getLectures - GET /api/getLectures?userId={userId}
 * Retrieve all lectures for a user
 */
async function getLecturesHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'getLectures - Request started');

  try {
    // Get userId from query parameters
    const userId = request.query.get('userId');

    if (!userId) {
      throw new Error('Missing required query parameter: userId');
    }

    Logger.info(context, `Fetching lectures for user: ${userId}`);

    // Query database
    const query = `
      SELECT 
        id, 
        title, 
        course, 
        userId, 
        blobUrl, 
        transcript, 
        summary, 
        keyConcepts, 
        flashcards, 
        createdAt
      FROM Lectures
      WHERE userId = '${userId}'
      ORDER BY createdAt DESC
    `;

    const lectures = await queryDb<Lecture>(query);

    const duration = Date.now() - startTime;
    Logger.info(context, `Retrieved ${lectures.length} lectures in ${duration}ms`);

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: lectures
      }
    };
  } catch (error) {
    Logger.error(context, 'getLectures failed', error);
    const { statusCode, body } = handleError(error);
    return {
      status: statusCode,
      jsonBody: body
    };
  }
}

app.http('getLectures', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getLecturesHandler,
  route: 'getLectures'
});
