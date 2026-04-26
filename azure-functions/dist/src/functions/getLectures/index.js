"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const db_1 = require("../shared/db");
const errors_1 = require("../shared/errors");
/**
 * getLectures - GET /api/getLectures?userId={userId}
 * Retrieve all lectures for a user
 */
async function getLecturesHandler(request, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'getLectures - Request started');
    try {
        // Get userId from query parameters
        const userId = request.query.get('userId');
        if (!userId) {
            throw new Error('Missing required query parameter: userId');
        }
        errors_1.Logger.info(context, `Fetching lectures for user: ${userId}`);
        // Query database
        const query = `
      SELECT 
        id, 
        title, 
        course, 
        userId, 
        blobUrl, 
        transcript, 
        summary, 
        keyConcepts, 
        flashcards, 
        createdAt
      FROM Lectures
      WHERE userId = '${userId}'
      ORDER BY createdAt DESC
    `;
        const lectures = await (0, db_1.queryDb)(query);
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