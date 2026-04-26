import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { uploadFile } from '@shared/blob';
import { sendQueueMessage } from '@shared/queue';
import { executeDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { envConfig } from '@shared/env';

/**
 * uploadLecture - POST /api/uploadLecture
 * Upload audio file, store metadata in database, and queue for processing
 */
async function uploadLectureHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'uploadLecture - Request started');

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
        }
      };
    }

    // Parse request body
    const body = (await request.json()) as any;
    const { title, course, userId, file } = body;

    // Validation
    if (!title || !course || !userId) {
      throw new ValidationError('Missing required fields: title, course, userId');
    }

    if (!file) {
      throw new ValidationError('No audio file provided');
    }

    // Convert base64 string to Buffer if needed
    const fileBuffer = typeof file === 'string' ? Buffer.from(file, 'base64') : file;

    Logger.info(context, `Uploading file for lecture: ${title}`);

    // Upload to blob storage
    const blobUrl = await uploadFile(fileBuffer, `${Date.now()}-${uuidv4()}.wav`);
    Logger.info(context, `File uploaded to blob: ${blobUrl}`);

    // Insert metadata into database
    const lectureId = uuidv4();
    const query = `
      INSERT INTO Lectures (id, title, course, userId, blobUrl, createdAt)
      VALUES ('${lectureId}', '${title.replace(/'/g, "''")}', '${course.replace(/'/g, "''")}', '${userId}', '${blobUrl}', GETDATE())
    `;

    await executeDb(query);
    Logger.info(context, `Lecture metadata stored: ${lectureId}`);

    // Send queue message for async processing
    await sendQueueMessage({
      lectureId: parseInt(lectureId.substring(0, 8), 16) % 2147483647, // Convert UUID to integer
      blobUrl
    });
    Logger.info(context, 'Queue message sent for processing');

    const duration = Date.now() - startTime;
    Logger.info(context, `uploadLecture completed in ${duration}ms`);

    return {
      status: 201,
      jsonBody: {
        success: true,
        data: {
          lectureId,
          blobUrl,
          message: 'Lecture uploaded successfully. Processing started.'
        }
      }
    };
  } catch (error) {
    Logger.error(context, 'uploadLecture failed', error);
    const { statusCode, body } = handleError(error);
    return {
      status: statusCode,
      jsonBody: body
    };
  }
}

app.http('uploadLecture', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: uploadLectureHandler,
  route: 'uploadLecture'
});
