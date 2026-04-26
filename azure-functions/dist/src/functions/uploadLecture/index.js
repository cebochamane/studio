"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const blob_1 = require("../shared/blob");
const queue_1 = require("../shared/queue");
const db_1 = require("../shared/db");
const errors_1 = require("../shared/errors");
const env_1 = require("../shared/env");
/**
 * uploadLecture - POST /api/uploadLecture
 * Upload audio file, store metadata in database, and queue for processing
 */
async function uploadLectureHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'uploadLecture - Request started');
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
        // Parse request body
        const body = await request.json();
        const { title, course, userId, file } = body;
        // Validation
        if (!title || !course || !userId) {
            throw new errors_1.ValidationError('Missing required fields: title, course, userId');
        }
        if (!file) {
            throw new errors_1.ValidationError('No audio file provided');
        }
        // Convert base64 string to Buffer if needed
        const fileBuffer = typeof file === 'string' ? Buffer.from(file, 'base64') : file;
        errors_1.Logger.info(context, `Uploading file for lecture: ${title}`);
        // Upload to blob storage
        const blobUrl = await (0, blob_1.uploadFile)(fileBuffer, `${Date.now()}-${(0, uuid_1.v4)()}.wav`);
        errors_1.Logger.info(context, `File uploaded to blob: ${blobUrl}`);
        // Insert metadata into database
        const lectureId = (0, uuid_1.v4)();
        const query = `
      INSERT INTO Lectures (id, title, course, userId, blobUrl, createdAt)
      VALUES ('${lectureId}', '${title.replace(/'/g, "''")}', '${course.replace(/'/g, "''")}', '${userId}', '${blobUrl}', GETDATE())
    `;
        await (0, db_1.executeDb)(query);
        errors_1.Logger.info(context, `Lecture metadata stored: ${lectureId}`);
        // Send queue message for async processing
        await (0, queue_1.sendQueueMessage)({
            lectureId: parseInt(lectureId.substring(0, 8), 16) % 2147483647,
            blobUrl
        });
        errors_1.Logger.info(context, 'Queue message sent for processing');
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