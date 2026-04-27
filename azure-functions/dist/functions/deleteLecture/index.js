"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const blob_1 = require("@shared/blob");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const auth_1 = require("@shared/auth");
const monitoring_1 = require("@shared/monitoring");
const retry_1 = require("@shared/retry");
/**
 * deleteLecture - DELETE /api/deleteLecture
 * Delete a lecture and its associated blob
 * Requires: JWT authentication token in Authorization header
 * Only the lecture owner can delete it
 */
async function deleteLectureHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'deleteLecture - Request started');
    // Initialize Sentry (safe to call multiple times)
    (0, monitoring_1.initializeSentry)();
    try {
        // Authenticate user
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        // Parse request body
        const body = (await request.json());
        const { lectureId } = body;
        if (!lectureId) {
            throw new errors_1.ValidationError('Missing required field: lectureId');
        }
        // Add breadcrumb for monitoring
        (0, monitoring_1.addBreadcrumb)(`Delete lecture: ${lectureId}`, { userId }, 'lecture');
        errors_1.Logger.info(context, `Deleting lecture: ${lectureId} for user: ${userId}`);
        // Get lecture from database using parameterized query (with retry)
        const query = 'SELECT id, blobUrl, userId FROM Lectures WHERE id = @lectureId';
        let lecture;
        try {
            lecture = await (0, retry_1.withRetry)(async () => (0, db_1.queryOneDb)(query, { lectureId }), {
                maxAttempts: 3,
                initialDelayMs: 50,
                shouldRetry: (error) => {
                    // Retry on transient errors
                    return error.message.includes('timeout') || error.message.includes('ECONNRESET');
                }
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to query lecture', error);
            throw error;
        }
        if (!lecture) {
            throw new errors_1.NotFoundError(`Lecture not found: ${lectureId}`);
        }
        // Authorize: user can only delete their own lectures
        (0, auth_1.authorizeResourceOwnership)(userId, lecture.userId);
        // Delete from blob storage (with retry)
        if (lecture && lecture.blobUrl) {
            try {
                const blobUrl = lecture.blobUrl;
                await (0, retry_1.withRetry)(async () => (0, blob_1.deleteFile)(blobUrl), {
                    maxAttempts: 3,
                    initialDelayMs: 100,
                    shouldRetry: (error) => {
                        return error.message.includes('timeout') || error.message.includes('503');
                    }
                });
                errors_1.Logger.info(context, `Deleted blob: ${lecture.blobUrl}`);
            }
            catch (blobError) {
                errors_1.Logger.warn(context, `Failed to delete blob: ${lecture.blobUrl}`, blobError);
                // Continue with database deletion even if blob deletion fails
            }
        }
        // Delete from database using parameterized query (with retry)
        try {
            await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)('DELETE FROM Lectures WHERE id = @lectureId', { lectureId }), {
                maxAttempts: 3,
                initialDelayMs: 50,
                shouldRetry: (error) => {
                    // Retry on transient errors
                    return error.message.includes('timeout') || error.message.includes('ECONNRESET');
                }
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to delete lecture from database', error);
            throw error;
        }
        errors_1.Logger.info(context, `Lecture deleted: ${lectureId}`);
        // Log successful deletion
        (0, monitoring_1.captureMessage)(`Lecture deleted: ${lectureId}`, 'info');
        const duration = Date.now() - startTime;
        errors_1.Logger.info(context, `deleteLecture completed in ${duration}ms`);
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: {
                    message: 'Lecture deleted successfully'
                }
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'deleteLecture failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return {
            status: statusCode,
            jsonBody: body
        };
    }
}
functions_1.app.http('deleteLecture', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    handler: deleteLectureHandler,
    route: 'deleteLecture'
});
//# sourceMappingURL=index.js.map