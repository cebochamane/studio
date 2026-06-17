import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError } from '@shared/errors';
import { queryDb } from '@shared/db';

interface SearchResult {
  id: string;
  userId: string;
  title: string;
  sourceType: string;
  content: string;
  url?: string;
  score: number;
  excerpt: string;
}

/**
 * Full-text search for sources relevant to a query
 * Uses FREETEXT for SQL Server full-text search
 */
async function searchSources(userId: string, query: string, limit: number = 5): Promise<SearchResult[]> {
  if (!query?.trim()) {
    return [];
  }

  try {
    // Use FREETEXT for relevance ranking in SQL Server
    // Returns sources where content contains query terms
    const results = await queryDb<SearchResult>(
      `SELECT TOP ${limit}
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
        CASE WHEN CHARINDEX(@query, content) > 0 THEN 1 ELSE 2 END`,
      {
        userId,
        query: query.trim().replace(/'/g, "''"),
        queryPrefix: query.trim() + '%'
      }
    );

    // If CONTAINS fails (full-text search not set up), fall back to LIKE search
    if (!results || results.length === 0) {
      return fallbackTextSearch(userId, query, limit);
    }

    return results;
  } catch {
    // Fallback to simple text search if full-text search fails
    return fallbackTextSearch(userId, query, limit);
  }
}

/**
 * Fallback simple LIKE-based search when full-text search is unavailable
 */
async function fallbackTextSearch(userId: string, query: string, limit: number): Promise<SearchResult[]> {
  const searchTerm = `%${query.trim().replace(/'/g, "''")}%`;

  const results = await queryDb<SearchResult>(
    `SELECT TOP ${limit}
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
    ORDER BY score DESC, updatedAt DESC`,
    {
      userId,
      searchTerm
    }
  );

  return results || [];
}

export async function sourcesSearchHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, `sources/search - ${request.method}`);

  try {
    const auth = authenticateRequest(request);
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
  } catch (error) {
    Logger.error(context, 'sources/search failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('sourcesSearch', {
  methods: ['GET', 'OPTIONS'],
  authLevel: 'anonymous',
  handler: sourcesSearchHandler
});
