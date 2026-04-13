import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { executeDb, queryOneDb } from '../shared/db';
import { deleteFile, blobManager } from '../shared/blob';
import { Logger, handleError, ValidationError, NotFoundError } from '../shared/errors';
import { ApiResponse, Lecture } from '../shared/types';
import { envConfig } from '../shared/env';

/**
 * deleteLecture - DELETE /api/deleteLecture
 * Delete a lecture and its associated blob file
 */
async function deleteLectureHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'deleteLecture - Request started');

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

    // Parse request body
    const body = await request.json();
    const { lectureId, userId } = body;

    // Validate input
    if (!lectureId || typeof lectureId !== 'string' || lectureId.trim() === '') {
      throw new ValidationError('Invalid or missing lectureId');
    }

    if (!userId || typeof userId !== 'string' || userId.trim() === '') {
      throw new ValidationError('Invalid or missing userId');
    }

    Logger.info(context, 'Input validation passed', { lectureId, userId });

    // Fetch lecture from database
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
      WHERE id = @id AND userId = @userId
    `;

    const lecture = await queryOneDb<Lecture>(query, {
      id: lectureId.trim(),
      userId: userId.trim()
    });

    if (!lecture) {
      throw new NotFoundError('Lecture not found or unauthorized');
    }

    Logger.info(context, 'Lecture found', { lectureId, lecture: lecture.title });

    // Delete from blob storage
    try {
      const blobName = blobManager.extractBlobNameFromUrl(lecture.blobUrl);
      if (blobName) {
        Logger.info(context, 'Deleting blob', { blobName });
        await deleteFile(blobName);
      }
    } catch (error) {
      Logger.warn(context, 'Failed to delete blob file', error);
      // Continue with database deletion even if blob deletion fails
    }

    // Delete from database
    const deleteQuery = `
      DELETE FROM Lectures
      WHERE id = @id AND userId = @userId
    `;

    const result = await executeDb(deleteQuery, {
      id: lectureId.trim(),
      userId: userId.trim()
    });

    if (result.rowsAffected === 0) {
      throw new NotFoundError('Failed to delete lecture from database');
    }

    const duration = Date.now() - startTime;
    Logger.info(context, 'deleteLecture - Request completed successfully', {
      lectureId,
      duration
    });

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          message: 'Lecture deleted successfully',
          lectureId
        }
      } as ApiResponse
    };
  } catch (error) {
    const errorData = handleError(error);
    Logger.error(context, 'deleteLecture - Error', error);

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

app.http('deleteLecture', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  handler: deleteLectureHandler
});
