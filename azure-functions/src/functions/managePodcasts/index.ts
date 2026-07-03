/**
 * Azure Function to manage podcasts
 * Stores and retrieves podcast metadata and URLs
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { Logger, handleError, ValidationError, NotFoundError } from '@shared/errors';
import { authenticateRequest } from '@shared/auth';
import { initializeSentry, captureMessage, addBreadcrumb } from '@shared/monitoring';
import { withRetry } from '@shared/retry';
import { withDatabaseTimeout } from '@shared/timeout';
import { v4 as uuidv4 } from 'uuid';

interface CreatePodcastRequest {
  lectureId: string;
  title: string;
  transcript: string;
  audioUrl: string;
  script?: string;
  durationMinutes?: number;
}

interface PodcastResponse {
  success: boolean;
  data?: any;
  error?: string;
}

/**
 * POST /api/podcasts
 * Create podcast record after generation
 */
async function createPodcastHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'createPodcast - Request started');

  initializeSentry();

  try {
    // Authenticate user
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    // Parse request
    const body = (await request.json()) as CreatePodcastRequest;
    const { lectureId, title, audioUrl, script = '', durationMinutes = 0 } = body;

    // Validate
    if (!lectureId || !audioUrl) {
      throw new ValidationError('Missing required fields: lectureId, audioUrl');
    }

    addBreadcrumb(`Create podcast for lecture ${lectureId}`, { userId }, 'podcast');

    // Verify lecture ownership
    const lecture = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          'SELECT userId FROM Lectures WHERE id = @lectureId',
          { lectureId }
        ),
      'Check lecture ownership'
    ) as { userId: string } | undefined;

    if (!lecture || lecture.userId !== userId) {
      throw new NotFoundError(`Lecture not found or access denied`);
    }

    // Create podcast record
    const podcastId = uuidv4();
    const now = new Date().toISOString();

    await withRetry(
      async () =>
        executeDb(
          `INSERT INTO Podcasts (id, lectureId, userId, title, audioUrl, script, durationMinutes, createdAt, updatedAt)
           VALUES (@id, @lectureId, @userId, @title, @audioUrl, @script, @durationMinutes, @createdAt, @updatedAt)`,
          {
            id: podcastId,
            lectureId,
            userId,
            title,
            audioUrl,
            script,
            durationMinutes,
            createdAt: now,
            updatedAt: now
          }
        ),
      {
        maxAttempts: 3,
        shouldRetry: (error) => !error.message.includes('UNIQUE')
      }
    );

    Logger.info(context, `Podcast created: ${podcastId}`);
    captureMessage(`Podcast created for lecture: ${lectureId}`, 'info');

    const duration = Date.now() - startTime;
    Logger.info(context, `createPodcast completed in ${duration}ms`);

    return {
      status: 201,
      jsonBody: {
        success: true,
        data: {
          podcastId,
          lectureId,
          audioUrl,
          createdAt: now
        }
      }
    };
  } catch (error) {
    Logger.error(context, 'createPodcast failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

/**
 * GET /api/podcasts/:lectureId
 * Get podcasts for a lecture
 */
async function getPodcastsHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'getPodcasts - Request started');

  initializeSentry();

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    const lectureId = request.query.get('lectureId');
    if (!lectureId) {
      throw new ValidationError('Missing required parameter: lectureId');
    }

    // Verify ownership
    const lecture = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          'SELECT userId FROM Lectures WHERE id = @lectureId',
          { lectureId }
        ),
      'Check lecture ownership'
    ) as { userId: string } | undefined;

    if (!lecture || lecture.userId !== userId) {
      throw new NotFoundError(`Lecture not found`);
    }

    // Get podcasts
    const podcasts = await withDatabaseTimeout(
      async () =>
        queryDb(
          `SELECT id, title, audioUrl, durationMinutes, createdAt FROM Podcasts 
           WHERE lectureId = @lectureId ORDER BY createdAt DESC`,
          { lectureId }
        ),
      'Get podcasts for lecture'
    );

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: podcasts
      }
    };
  } catch (error) {
    Logger.error(context, 'getPodcasts failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

/**
 * DELETE /api/podcasts/:podcastId
 * Delete a podcast
 */
async function deletePodcastHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'deletePodcast - Request started');

  initializeSentry();

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    const body = (await request.json()) as { podcastId: string };
    const { podcastId } = body;

    if (!podcastId) {
      throw new ValidationError('Missing required field: podcastId');
    }

    // Verify ownership
    const podcast = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          `SELECT userId FROM Podcasts WHERE id = @podcastId`,
          { podcastId }
        ),
      'Check podcast ownership'
    ) as { userId: string } | undefined;

    if (!podcast || podcast.userId !== userId) {
      throw new NotFoundError(`Podcast not found`);
    }

    // Delete from database
    await withRetry(
      async () =>
        executeDb(
          `DELETE FROM Podcasts WHERE id = @podcastId`,
          { podcastId }
        ),
      { maxAttempts: 3 }
    );

    Logger.info(context, `Podcast deleted: ${podcastId}`);

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: { message: 'Podcast deleted' }
      }
    };
  } catch (error) {
    Logger.error(context, 'deletePodcast failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('createPodcast', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: createPodcastHandler,
  route: 'podcasts'
});

// Previously registered on GET 'podcasts' (colliding with podcastsList).
// Moved to 'podcasts/by-lecture' — callers must pass ?lectureId=<id>.
app.http('getPodcasts', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getPodcastsHandler,
  route: 'podcasts/by-lecture'
});

app.http('deletePodcast', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  handler: deletePodcastHandler,
  route: 'podcasts'
});
