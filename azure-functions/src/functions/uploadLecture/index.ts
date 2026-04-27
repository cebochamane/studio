import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { uploadFile } from '@shared/blob';
import { sendQueueMessage } from '@shared/queue';
import { executeDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { authenticateRequest } from '@shared/auth';
import { initializeSentry, captureMessage, addBreadcrumb } from '@shared/monitoring';
import { withRetry } from '@shared/retry';

interface UploadLectureRequest {
  title: string;
  course: string;
  file: string | Buffer;
}

/**
 * uploadLecture - POST /api/uploadLecture
 * Upload audio file, store metadata in database, and queue for processing
 * Requires: JWT authentication token in Authorization header
 */
async function uploadLectureHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  const startTime = Date.now();
  Logger.info(context, 'uploadLecture - Request started');

  // Initialize Sentry (safe to call multiple times)
  initializeSentry();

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

    // Authenticate user
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    // Parse request body
    const body = (await request.json()) as UploadLectureRequest;
    const { title, course, file } = body;

    // Add breadcrumb for monitoring
    addBreadcrumb(`Upload lecture: ${title}`, { userId, course }, 'lecture');

    // Validation
    if (!title || !course) {
      throw new ValidationError('Missing required fields: title, course');
    }

    if (!file) {
      throw new ValidationError('No audio file provided');
    }

    // Validate title and course lengths
    if (title.length > 500) {
      throw new ValidationError('Title must be 500 characters or less');
    }

    if (course.length > 500) {
      throw new ValidationError('Course must be 500 characters or less');
    }

    // Convert base64 string to Buffer if needed
    const fileBuffer = typeof file === 'string' ? Buffer.from(file, 'base64') : file;

    // Validate file size (max 100MB)
    const maxSize = 100 * 1024 * 1024; // 100MB
    if (fileBuffer.length > maxSize) {
      throw new ValidationError('File size exceeds 100MB limit');
    }

    Logger.info(context, `Uploading file for lecture: ${title} by user: ${userId}`);

    // Upload to blob storage (with retry for transient failures)
    let blobUrl: string;
    try {
      blobUrl = await withRetry(
        async () => uploadFile(fileBuffer, `${Date.now()}-${uuidv4()}.wav`),
        {
          maxAttempts: 3,
          initialDelayMs: 100,
          shouldRetry: (error) => {
            // Retry on network errors
            return error.message.includes('timeout') || 
                   error.message.includes('ECONNRESET') ||
                   error.message.includes('503');
          }
        }
      );
    } catch (error) {
      Logger.error(context, 'Failed to upload file to blob storage', error);
      throw error;
    }
    Logger.info(context, `File uploaded to blob: ${blobUrl}`);

    // Insert metadata into database using parameterized query (with retry)
    const lectureId = uuidv4();
    const now = new Date().toISOString();

    try {
      await withRetry(
        async () =>
          executeDb(
            `INSERT INTO Lectures (id, title, course, userId, blobUrl, createdAt, updatedAt)
             VALUES (@id, @title, @course, @userId, @blobUrl, @createdAt, @updatedAt)`,
            {
              id: lectureId,
              title,
              course,
              userId,
              blobUrl,
              createdAt: now,
              updatedAt: now
            }
          ),
        {
          maxAttempts: 3,
          initialDelayMs: 50,
          shouldRetry: (error) => {
            // Don't retry on unique constraint violations
            if (error.message.includes('UNIQUE')) {
              return false;
            }
            // Retry on transient errors
            return error.message.includes('timeout') || error.message.includes('ECONNRESET');
          }
        }
      );
    } catch (error) {
      Logger.error(context, 'Failed to store lecture metadata', error);
      throw error;
    }

    Logger.info(context, `Lecture metadata stored: ${lectureId}`);

    // Send queue message for async processing (with retry)
    try {
      await withRetry(
        async () =>
          sendQueueMessage({
            lectureId: parseInt(lectureId.substring(0, 8), 16) % 2147483647,
            blobUrl
          }),
        {
          maxAttempts: 3,
          initialDelayMs: 100,
          shouldRetry: (error) => {
            return error.message.includes('timeout') || error.message.includes('503');
          }
        }
      );
    } catch (error) {
      Logger.error(context, 'Failed to queue processing message', error);
      // Log warning but don't fail - file is already uploaded
      addBreadcrumb(`Queue message failed for lecture ${lectureId}`, { error: error instanceof Error ? error.message : String(error) }, 'warning');
    }

    Logger.info(context, 'Queue message sent for processing');

    // Log successful upload
    captureMessage(`Lecture uploaded: ${title}`, 'info');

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
