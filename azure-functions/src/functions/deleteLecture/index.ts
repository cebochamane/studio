import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { deleteFile } from '@shared/blob';
import { executeDb, queryOneDb } from '@shared/db';
import { Logger, handleError, ValidationError, NotFoundError } from '@shared/errors';
import { Lecture } from '@shared/types';
import { authenticateRequest, authorizeResourceOwnership } from '@shared/auth';
import { initializeSentry, captureMessage, addBreadcrumb } from '@shared/monitoring';
import { withRetry } from '@shared/retry';

interface DeleteLectureRequest {
  lectureId: string;
}

/**
 * deleteLecture - DELETE /api/deleteLecture
 * Delete a lecture and its associated blob
 * Requires: JWT authentication token in Authorization header
 * Only the lecture owner can delete it
 */
async function deleteLectureHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'deleteLecture - Request started');

  // Initialize Sentry (safe to call multiple times)
  initializeSentry();

  try {
    // Authenticate user
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    // Parse request body
    const body = (await request.json()) as DeleteLectureRequest;
    const { lectureId } = body;

    if (!lectureId) {
      throw new ValidationError('Missing required field: lectureId');
    }

    // Add breadcrumb for monitoring
    addBreadcrumb(`Delete lecture: ${lectureId}`, { userId }, 'lecture');

    Logger.info(context, `Deleting lecture: ${lectureId} for user: ${userId}`);

    // Get lecture from database using parameterized query (with retry)
    const query = 'SELECT id, blobUrl, userId FROM Lectures WHERE id = @lectureId';
    let lecture: Lecture | null;
    try {
      lecture = await withRetry(
        async () => queryOneDb<Lecture>(query, { lectureId }),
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
      Logger.error(context, 'Failed to query lecture', error);
      throw error;
    }

    if (!lecture) {
      throw new NotFoundError(`Lecture not found: ${lectureId}`);
    }

    // Authorize: user can only delete their own lectures
    authorizeResourceOwnership(userId, lecture.userId);

    // Delete from blob storage (with retry)
    if (lecture && lecture.blobUrl) {
      try {
        const blobUrl = lecture.blobUrl;
        await withRetry(
          async () => deleteFile(blobUrl),
          {
            maxAttempts: 3,
            initialDelayMs: 100,
            shouldRetry: (error) => {
              return error.message.includes('timeout') || error.message.includes('503');
            }
          }
        );
        Logger.info(context, `Deleted blob: ${lecture.blobUrl}`);
      } catch (blobError) {
        Logger.warn(context, `Failed to delete blob: ${lecture.blobUrl}`, blobError);
        // Continue with database deletion even if blob deletion fails
      }
    }

    // Delete from database using parameterized query (with retry)
    try {
      await withRetry(
        async () => executeDb('DELETE FROM Lectures WHERE id = @lectureId', { lectureId }),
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
      Logger.error(context, 'Failed to delete lecture from database', error);
      throw error;
    }

    Logger.info(context, `Lecture deleted: ${lectureId}`);

    // Log successful deletion
    captureMessage(`Lecture deleted: ${lectureId}`, 'info');

    const duration = Date.now() - startTime;
    Logger.info(context, `deleteLecture completed in ${duration}ms`);

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          message: 'Lecture deleted successfully'
        }
      }
    };
  } catch (error) {
    Logger.error(context, 'deleteLecture failed', error);
    const { statusCode, body } = handleError(error);
    return {
      status: statusCode,
      jsonBody: body
    };
  }
}

app.http('deleteLecture', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  handler: deleteLectureHandler,
  route: 'deleteLecture'
});
