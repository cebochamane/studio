import { app, HttpRequest, HttpResponseInit, Context, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { uploadFile, deleteFile } from '../shared/blob';
import { sendQueueMessage } from '../shared/queue';
import { executeDb, queryOneDb } from '../shared/db';
import { Logger, handleError, ValidationError } from '../shared/errors';
import { ApiResponse, Lecture } from '../shared/types';
import { envConfig } from '../shared/env';

/**
 * uploadLecture - POST /api/uploadLecture
 * Upload audio file, store metadata, and queue for processing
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
        } as ApiResponse
      };
    }

    // Parse request body
    const body = await request.json();
    const { title, course, userId, file } = body;

    // Validate input
    if (!title || typeof title !== 'string' || title.trim() === '') {
      throw new ValidationError('Invalid or missing title');
    }

    if (!course || typeof course !== 'string' || course.trim() === '') {
      throw new ValidationError('Invalid or missing course');
    }

    if (!userId || typeof userId !== 'string' || userId.trim() === '') {
      throw new ValidationError('Invalid or missing userId');
    }

    if (!file) {
      throw new ValidationError('File is required');
    }

    // Decode file if it's base64
    let fileBuffer: Buffer;
    if (typeof file === 'string') {
      fileBuffer = Buffer.from(file, 'base64');
    } else if (Buffer.isBuffer(file)) {
      fileBuffer = file;
    } else {
      throw new ValidationError('Invalid file format');
    }

    if (fileBuffer.length === 0) {
      throw new ValidationError('File is empty');
    }

    // Limit file size (100MB)
    const MAX_FILE_SIZE = 100 * 1024 * 1024;
    if (fileBuffer.length > MAX_FILE_SIZE) {
      throw new ValidationError('File is too large (max 100MB)');
    }

    Logger.info(context, 'File validation passed', {
      fileSize: fileBuffer.length,
      title,
      course
    });

    // Generate IDs
    const lectureId = uuidv4();
    const blobFileName = `lectures/${userId}/${lectureId}.wav`;

    // Upload to blob storage
    Logger.info(context, 'Uploading to blob storage', { blobFileName });
    const { blobUrl } = await uploadFile(blobFileName, fileBuffer, 'audio/wav');

    // Save metadata to database
    Logger.info(context, 'Saving metadata to database', { lectureId });
    const insertQuery = `
      INSERT INTO Lectures 
      (id, title, course, userId, blobUrl, createdAt, updatedAt)
      VALUES (@id, @title, @course, @userId, @blobUrl, GETDATE(), GETDATE())
    `;

    await executeDb(insertQuery, {
      id: lectureId,
      title: title.trim(),
      course: course.trim(),
      userId: userId.trim(),
      blobUrl
    });

    // Send queue message for processing
    Logger.info(context, 'Sending queue message', { lectureId });
    await sendQueueMessage({
      lectureId,
      blobUrl,
      userId: userId.trim(),
      title: title.trim(),
      course: course.trim()
    });

    const duration = Date.now() - startTime;
    Logger.info(context, 'uploadLecture - Request completed successfully', {
      lectureId,
      duration
    });

    return {
      status: 201,
      jsonBody: {
        success: true,
        data: {
          lectureId,
          blobUrl
        }
      } as ApiResponse
    };
  } catch (error) {
    const errorData = handleError(error);
    Logger.error(context, 'uploadLecture - Error', error);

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

app.http('uploadLecture', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: uploadLectureHandler
});
