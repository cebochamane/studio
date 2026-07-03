"use strict";
/**
 * Azure Function to manage podcasts
 * Stores and retrieves podcast metadata and URLs
 */
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const auth_1 = require("@shared/auth");
const monitoring_1 = require("@shared/monitoring");
const retry_1 = require("@shared/retry");
const timeout_1 = require("@shared/timeout");
const uuid_1 = require("uuid");
/**
 * POST /api/podcasts
 * Create podcast record after generation
 */
async function createPodcastHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'createPodcast - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        // Authenticate user
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        // Parse request
        const body = (await request.json());
        const { lectureId, title, audioUrl, script = '', durationMinutes = 0 } = body;
        // Validate
        if (!lectureId || !audioUrl) {
            throw new errors_1.ValidationError('Missing required fields: lectureId, audioUrl');
        }
        (0, monitoring_1.addBreadcrumb)(`Create podcast for lecture ${lectureId}`, { userId }, 'podcast');
        // Verify lecture ownership
        const lecture = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)('SELECT userId FROM Lectures WHERE id = @lectureId', { lectureId }), 'Check lecture ownership');
        if (!lecture || lecture.userId !== userId) {
            throw new errors_1.NotFoundError(`Lecture not found or access denied`);
        }
        // Create podcast record
        const podcastId = (0, uuid_1.v4)();
        const now = new Date().toISOString();
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`INSERT INTO Podcasts (id, lectureId, userId, title, audioUrl, script, durationMinutes, createdAt, updatedAt)
           VALUES (@id, @lectureId, @userId, @title, @audioUrl, @script, @durationMinutes, @createdAt, @updatedAt)`, {
            id: podcastId,
            lectureId,
            userId,
            title,
            audioUrl,
            script,
            durationMinutes,
            createdAt: now,
            updatedAt: now
        }), {
            maxAttempts: 3,
            shouldRetry: (error) => !error.message.includes('UNIQUE')
        });
        errors_1.Logger.info(context, `Podcast created: ${podcastId}`);
        (0, monitoring_1.captureMessage)(`Podcast created for lecture: ${lectureId}`, 'info');
        const duration = Date.now() - startTime;
        errors_1.Logger.info(context, `createPodcast completed in ${duration}ms`);
        return {
            status: 201,
            jsonBody: {
                success: true,
                data: {
                    podcastId,
                    lectureId,
                    audioUrl,
                    createdAt: now
                }
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'createPodcast failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
/**
 * GET /api/podcasts/:lectureId
 * Get podcasts for a lecture
 */
async function getPodcastsHandler(request, context) {
    errors_1.Logger.info(context, 'getPodcasts - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        const lectureId = request.query.get('lectureId');
        if (!lectureId) {
            throw new errors_1.ValidationError('Missing required parameter: lectureId');
        }
        // Verify ownership
        const lecture = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)('SELECT userId FROM Lectures WHERE id = @lectureId', { lectureId }), 'Check lecture ownership');
        if (!lecture || lecture.userId !== userId) {
            throw new errors_1.NotFoundError(`Lecture not found`);
        }
        // Get podcasts
        const podcasts = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryDb)(`SELECT id, title, audioUrl, durationMinutes, createdAt FROM Podcasts 
           WHERE lectureId = @lectureId ORDER BY createdAt DESC`, { lectureId }), 'Get podcasts for lecture');
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: podcasts
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'getPodcasts failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
/**
 * DELETE /api/podcasts/:podcastId
 * Delete a podcast
 */
async function deletePodcastHandler(request, context) {
    errors_1.Logger.info(context, 'deletePodcast - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        const body = (await request.json());
        const { podcastId } = body;
        if (!podcastId) {
            throw new errors_1.ValidationError('Missing required field: podcastId');
        }
        // Verify ownership
        const podcast = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)(`SELECT userId FROM Podcasts WHERE id = @podcastId`, { podcastId }), 'Check podcast ownership');
        if (!podcast || podcast.userId !== userId) {
            throw new errors_1.NotFoundError(`Podcast not found`);
        }
        // Delete from database
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`DELETE FROM Podcasts WHERE id = @podcastId`, { podcastId }), { maxAttempts: 3 });
        errors_1.Logger.info(context, `Podcast deleted: ${podcastId}`);
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: { message: 'Podcast deleted' }
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'deletePodcast failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('createPodcast', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: createPodcastHandler,
    route: 'podcasts'
});
// Previously registered on GET 'podcasts' (colliding with podcastsList).
// Moved to 'podcasts/by-lecture' — callers must pass ?lectureId=<id>.
functions_1.app.http('getPodcasts', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getPodcastsHandler,
    route: 'podcasts/by-lecture'
});
functions_1.app.http('deletePodcast', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    handler: deletePodcastHandler,
    route: 'podcasts'
});
//# sourceMappingURL=index.js.map