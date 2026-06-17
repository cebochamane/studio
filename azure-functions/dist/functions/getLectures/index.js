"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const auth_1 = require("@shared/auth");
const monitoring_1 = require("@shared/monitoring");
const retry_1 = require("@shared/retry");
/**
 * getLectures - GET /api/getLectures
 * Retrieve all lectures for authenticated user
 * Requires: JWT authentication token in Authorization header
 */
async function getLecturesHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'getLectures - Request started');
    // Initialize Sentry (safe to call multiple times)
    (0, monitoring_1.initializeSentry)();
    try {
        // Authenticate user
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        // Add breadcrumb for monitoring
        (0, monitoring_1.addBreadcrumb)(`Get lectures for user`, { userId }, 'lecture');
        errors_1.Logger.info(context, `Fetching lectures for user: ${userId}`);
        // Query database using parameterized query (with retry)
        const query = `
      SELECT 
        id, 
        title, 
        course, 
        userId, 
        blobUrl, 
        processingStatus,
        processingError,
        transcript, 
        summary, 
        keyConcepts, 
        flashcards, 
        processedAt,
        createdAt,
        updatedAt
      FROM Lectures
      WHERE userId = @userId
      ORDER BY createdAt DESC
    `;
        let lectures;
        try {
            lectures = await (0, retry_1.withRetry)(async () => (0, db_1.queryDb)(query, { userId }), {
                maxAttempts: 3,
                initialDelayMs: 50,
                shouldRetry: (error) => {
                    // Retry on transient errors
                    return error.message.includes('timeout') || error.message.includes('ECONNRESET');
                }
            });
        }
        catch (error) {
            errors_1.Logger.error(context, 'Failed to query lectures', error);
            throw error;
        }
        const duration = Date.now() - startTime;
        errors_1.Logger.info(context, `Retrieved ${lectures.length} lectures in ${duration}ms`);
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: lectures
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'getLectures failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return {
            status: statusCode,
            jsonBody: body
        };
    }
}
functions_1.app.http('getLectures', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getLecturesHandler,
    route: 'getLectures'
});
//# sourceMappingURL=index.js.map