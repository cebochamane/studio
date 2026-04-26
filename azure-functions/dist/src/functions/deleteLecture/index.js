"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const blob_1 = require("../shared/blob");
const db_1 = require("../shared/db");
const errors_1 = require("../shared/errors");
/**
 * deleteLecture - DELETE /api/deleteLecture
 * Delete a lecture and its associated blob
 */
async function deleteLectureHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'deleteLecture - Request started');
    try {
        // Parse request body
        const body = await request.json();
        const { lectureId } = body;
        if (!lectureId) {
            throw new errors_1.ValidationError('Missing required field: lectureId');
        }
        errors_1.Logger.info(context, `Deleting lecture: ${lectureId}`);
        // Get lecture from database
        const query = `SELECT id, blobUrl FROM Lectures WHERE id = '${lectureId}'`;
        const lecture = await (0, db_1.queryOneDb)(query);
        if (!lecture) {
            throw new errors_1.NotFoundError(`Lecture not found: ${lectureId}`);
        }
        // Delete from blob storage
        if (lecture.blobUrl) {
            try {
                await (0, blob_1.deleteFile)(lecture.blobUrl);
                errors_1.Logger.info(context, `Deleted blob: ${lecture.blobUrl}`);
            }
            catch (blobError) {
                errors_1.Logger.warn(context, `Failed to delete blob: ${lecture.blobUrl}`, blobError);
                // Continue with database deletion even if blob deletion fails
            }
        }
        // Delete from database
        const deleteQuery = `DELETE FROM Lectures WHERE id = '${lectureId}'`;
        await (0, db_1.executeDb)(deleteQuery);
        errors_1.Logger.info(context, `Lecture deleted: ${lectureId}`);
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