"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sourcesSearchHandler = void 0;
const functions_1 = require("@azure/functions");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
/**
 * Full-text search for sources relevant to a query
 * Uses FREETEXT for SQL Server full-text search
 */
async function searchSources(userId, query, limit = 5) {
    if (!query?.trim()) {
        return [];
    }
    try {
        // Use FREETEXT for relevance ranking in SQL Server
        // Returns sources where content contains query terms
        const results = await (0, db_1.queryDb)(`SELECT TOP ${limit}
        id,
        userId,
        title,
        sourceType,
        content,
        url,
        1.0 as score,
        CASE 
          WHEN LEN(content) > 200
          THEN SUBSTRING(content, 1, 200) + '...'
          ELSE content
        END as excerpt
      FROM Sources
      WHERE userId = @userId
        AND (
          CONTAINS(content, @query)
          OR CONTAINS(title, @query)
          OR CONTAINS(transcript, @query)
        )
      ORDER BY 
        CASE WHEN title LIKE @queryPrefix THEN 1 ELSE 2 END,
        CASE WHEN CHARINDEX(@query, content) > 0 THEN 1 ELSE 2 END`, {
            userId,
            query: query.trim().replace(/'/g, "''"),
            queryPrefix: query.trim() + '%'
        });
        // If CONTAINS fails (full-text search not set up), fall back to LIKE search
        if (!results || results.length === 0) {
            return fallbackTextSearch(userId, query, limit);
        }
        return results;
    }
    catch {
        // Fallback to simple text search if full-text search fails
        return fallbackTextSearch(userId, query, limit);
    }
}
/**
 * Fallback simple LIKE-based search when full-text search is unavailable
 */
async function fallbackTextSearch(userId, query, limit) {
    const searchTerm = `%${query.trim().replace(/'/g, "''")}%`;
    const results = await (0, db_1.queryDb)(`SELECT TOP ${limit}
      id,
      userId,
      title,
      sourceType,
      content,
      url,
      CASE 
        WHEN title LIKE @searchTerm THEN 2.0
        WHEN content LIKE @searchTerm THEN 1.0
        ELSE 0.5
      END as score,
      CASE 
        WHEN LEN(content) > 200
        THEN SUBSTRING(content, 1, 200) + '...'
        ELSE content
      END as excerpt
    FROM Sources
    WHERE userId = @userId
      AND (
        title LIKE @searchTerm
        OR content LIKE @searchTerm
        OR transcript LIKE @searchTerm
      )
    ORDER BY score DESC, updatedAt DESC`, {
        userId,
        searchTerm
    });
    return results || [];
}
async function sourcesSearchHandler(request, context) {
    errors_1.Logger.info(context, `sources/search - ${request.method}`);
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        if (request.method === 'GET') {
            const query = request.query.get('q') || '';
            const limit = parseInt(request.query.get('limit') || '5', 10);
            if (!query.trim()) {
                return { status: 200, jsonBody: { success: true, data: [] } };
            }
            const results = await searchSources(userId, query, limit);
            return { status: 200, jsonBody: { success: true, data: results } };
        }
        return { status: 405, jsonBody: { success: false, error: 'Method not allowed' } };
    }
    catch (error) {
        errors_1.Logger.error(context, 'sources/search failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
exports.sourcesSearchHandler = sourcesSearchHandler;
functions_1.app.http('sourcesSearch', {
    methods: ['GET', 'OPTIONS'],
    authLevel: 'anonymous',
    handler: sourcesSearchHandler
});
//# sourceMappingURL=search.js.map