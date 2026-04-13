import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { queryDb } from '../shared/db';
import { Logger, handleError, NotFoundError } from '../shared/errors';
import { ApiResponse, Lecture } from '../shared/types';
import { envConfig } from '../shared/env';

/**
 * getLectures - GET /api/getLectures
 * Retrieve all lectures for a user
 */
async function getLecturesHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'getLectures - Request started');

  try {
    // Validate environment
    const envCheck = envConfig.validate();
    if (!envCheck.valid) {
      return {
        status: 503,
        jsonBody: {
          success: false,
          error: 'Service configuration incomplete',
          details: envCheck.missingVars
        } as ApiResponse
      };
    }

    // Get userId from query parameters
    const userId = request.query.get('userId');

    if (!userId || typeof userId !== 'string' || userId.trim() === '') {
      throw new NotFoundError('Missing or invalid userId parameter');
    }

    // Get pagination parameters
    const limit = Math.min(parseInt(request.query.get('limit') || '100'), 1000);
    const offset = parseInt(request.query.get('offset') || '0');

    Logger.info(context, 'Query parameters', { userId, limit, offset });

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
        createdAt,
        updatedAt
      FROM Lectures
      WHERE userId = @userId
      ORDER BY createdAt DESC
      OFFSET @offset ROWS
      FETCH NEXT @limit ROWS ONLY
    `;

    const lectures = await queryDb<Lecture>(query, {
      userId: userId.trim(),
      offset,
      limit
    });

    // Parse JSON fields
    const processedLectures = lectures.map((lecture) => ({
      ...lecture,
      keyConcepts: lecture.keyConcepts ? JSON.parse(lecture.keyConcepts) : [],
      flashcards: lecture.flashcards ? JSON.parse(lecture.flashcards) : []
    }));

    const duration = Date.now() - startTime;
    Logger.info(context, 'getLectures - Request completed successfully', {
      count: lectures.length,
      duration
    });

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: processedLectures
      } as ApiResponse
    };
  } catch (error) {
    const errorData = handleError(error);
    Logger.error(context, 'getLectures - Error', error);

    return {
      status: errorData.statusCode,
      jsonBody: {
        success: false,
        error: errorData.error,
        details: errorData.details
      } as ApiResponse
    };
  }
}

app.http('getLectures', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getLecturesHandler
});
