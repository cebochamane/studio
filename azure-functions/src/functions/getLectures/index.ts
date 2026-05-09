import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { queryDb } from '@shared/db';
import { Logger, handleError } from '@shared/errors';
import { Lecture } from '@shared/types';
import { authenticateRequest } from '@shared/auth';
import { initializeSentry, addBreadcrumb } from '@shared/monitoring';
import { withRetry } from '@shared/retry';

/**
 * getLectures - GET /api/getLectures
 * Retrieve all lectures for authenticated user
 * Requires: JWT authentication token in Authorization header
 */
async function getLecturesHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'getLectures - Request started');

  // Initialize Sentry (safe to call multiple times)
  initializeSentry();

  try {
    // Authenticate user
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    // Add breadcrumb for monitoring
    addBreadcrumb(`Get lectures for user`, { userId }, 'lecture');

    Logger.info(context, `Fetching lectures for user: ${userId}`);

    // Query database using parameterized query (with retry)
    const query = `
      SELECT 
        id, 
        title, 
        course, 
        userId, 
        blobUrl, 
        processingStatus,
        processingError,
        transcript, 
        summary, 
        keyConcepts, 
        flashcards, 
        processedAt,
        createdAt,
        updatedAt
      FROM Lectures
      WHERE userId = @userId
      ORDER BY createdAt DESC
    `;

    let lectures: Lecture[];
    try {
      lectures = await withRetry(
        async () => queryDb<Lecture>(query, { userId }),
        {
          maxAttempts: 3,
          initialDelayMs: 50,
          shouldRetry: (error) => {
            // Retry on transient errors
            return error.message.includes('timeout') || error.message.includes('ECONNRESET');
          }
        }
      );
    } catch (error) {
      Logger.error(context, 'Failed to query lectures', error);
      throw error;
    }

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
