"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const blob_1 = require("@shared/blob");
const queue_1 = require("@shared/queue");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const env_1 = require("@shared/env");
const auth_1 = require("@shared/auth");
const monitoring_1 = require("@shared/monitoring");
const retry_1 = require("@shared/retry");
/**
 * uploadLecture - POST /api/uploadLecture
 * Upload audio file, store metadata in database, and queue for processing
 * Requires: JWT authentication token in Authorization header
 */
async function uploadLectureHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'uploadLecture - Request started');
    // Initialize Sentry (safe to call multiple times)
    (0, monitoring_1.initializeSentry)();
    try {
        // Validate environment
        const envCheck = env_1.envConfig.validate();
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
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        // Parse request body
        const body = (await request.json());
        const { title, course, file } = body;
        // Add breadcrumb for monitoring
        (0, monitoring_1.addBreadcrumb)(`Upload lecture: ${title}`, { userId, course }, 'lecture');
        // Validation
        if (!title || !course) {
            throw new errors_1.ValidationError('Missing required fields: title, course');
        }
        if (!file) {
            throw new errors_1.ValidationError('No audio file provided');
        }
        // Validate title and course lengths
        if (title.length > 500) {
            throw new errors_1.ValidationError('Title must be 500 characters or less');
        }
        if (course.length > 500) {
            throw new errors_1.ValidationError('Course must be 500 characters or less');
        }
        // Convert base64 string to Buffer if needed
        const fileBuffer = typeof file === 'string' ? Buffer.from(file, 'base64') : file;
        // Validate file size (max 100MB)
        const maxSize = 100 * 1024 * 1024; // 100MB
        if (fileBuffer.length > maxSize) {
            throw new errors_1.ValidationError('File size exceeds 100MB limit');
        }
        errors_1.Logger.info(context, `Uploading file for lecture: ${title} by user: ${userId}`);
        // Upload to blob storage (with retry for transient failures)
        let blobUrl;
        try {
            blobUrl = await (0, retry_1.withRetry)(async () => (0, blob_1.uploadFile)(fileBuffer, `${Date.now()}-${(0, uuid_1.v4)()}.wav`), {
                maxAttempts: 3,
                initialDelayMs: 100,
                shouldRetry: (error) => {
                    // Retry on network errors
                    return error.message.includes('timeout') ||
                        error.message.includes('ECONNRESET') ||
                        error.message.includes('503');
                }
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to upload file to blob storage', error);
            throw error;
        }
        errors_1.Logger.info(context, `File uploaded to blob: ${blobUrl}`);
        // Insert metadata into database using parameterized query (with retry)
        const lectureId = (0, uuid_1.v4)();
        const now = new Date().toISOString();
        try {
            await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`INSERT INTO Lectures (id, title, course, userId, blobUrl, createdAt, updatedAt)
             VALUES (@id, @title, @course, @userId, @blobUrl, @createdAt, @updatedAt)`, {
                id: lectureId,
                title,
                course,
                userId,
                blobUrl,
                createdAt: now,
                updatedAt: now
            }), {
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
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to store lecture metadata', error);
            throw error;
        }
        errors_1.Logger.info(context, `Lecture metadata stored: ${lectureId}`);
        // Send queue message for async processing (with retry)
        try {
            await (0, retry_1.withRetry)(async () => (0, queue_1.sendQueueMessage)({
                lectureId: parseInt(lectureId.substring(0, 8), 16) % 2147483647,
                blobUrl
            }), {
                maxAttempts: 3,
                initialDelayMs: 100,
                shouldRetry: (error) => {
                    return error.message.includes('timeout') || error.message.includes('503');
                }
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to queue processing message', error);
            // Log warning but don't fail - file is already uploaded
            (0, monitoring_1.addBreadcrumb)(`Queue message failed for lecture ${lectureId}`, { error: error instanceof Error ? error.message : String(error) }, 'warning');
        }
        errors_1.Logger.info(context, 'Queue message sent for processing');
        // Log successful upload
        (0, monitoring_1.captureMessage)(`Lecture uploaded: ${title}`, 'info');
        const duration = Date.now() - startTime;
        errors_1.Logger.info(context, `uploadLecture completed in ${duration}ms`);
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
    }
    catch (error) {
        errors_1.Logger.error(context, 'uploadLecture failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return {
            status: statusCode,
            jsonBody: body
        };
    }
}
functions_1.app.http('uploadLecture', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: uploadLectureHandler,
    route: 'uploadLecture'
});
//# sourceMappingURL=index.js.map