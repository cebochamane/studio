import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { deleteFile } from '@shared/blob';
import { executeDb, queryOneDb } from '@shared/db';
import { Logger, handleError, ValidationError, NotFoundError } from '@shared/errors';
import { Lecture } from '@shared/types';

/**
 * deleteLecture - DELETE /api/deleteLecture
 * Delete a lecture and its associated blob
 */
async function deleteLectureHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'deleteLecture - Request started');

  try {
    // Parse request body
    const body = (await request.json()) as any;
    const { lectureId } = body;

    if (!lectureId) {
      throw new ValidationError('Missing required field: lectureId');
    }

    Logger.info(context, `Deleting lecture: ${lectureId}`);

    // Get lecture from database
    const query = `SELECT id, blobUrl FROM Lectures WHERE id = '${lectureId}'`;
    const lecture = await queryOneDb<Lecture>(query);

    if (!lecture) {
      throw new NotFoundError(`Lecture not found: ${lectureId}`);
    }

    // Delete from blob storage
    if (lecture.blobUrl) {
      try {
        await deleteFile(lecture.blobUrl);
        Logger.info(context, `Deleted blob: ${lecture.blobUrl}`);
      } catch (blobError) {
        Logger.warn(context, `Failed to delete blob: ${lecture.blobUrl}`, blobError);
        // Continue with database deletion even if blob deletion fails
      }
    }

    // Delete from database
    const deleteQuery = `DELETE FROM Lectures WHERE id = '${lectureId}'`;
    await executeDb(deleteQuery);

    Logger.info(context, `Lecture deleted: ${lectureId}`);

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
