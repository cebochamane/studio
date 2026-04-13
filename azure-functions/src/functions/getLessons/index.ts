import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { Pool } from '@azure/data-tables';
import jwt from 'jsonwebtoken';

// Database connection
const pool = new Pool(process.env.AZURE_SQL_CONNECTION_STRING);

/**
 * Get Lessons Function
 * GET /api/getLessons
 * Requires JWT authentication
 */
export async function getLessons(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log('GetLessons function processed request');

    try {
        // Extract JWT token from Authorization header
        const authHeader = request.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return {
                status: 401,
                jsonBody: {
                    success: false,
                    error: 'Authorization token required'
                }
            };
        }

        const token = authHeader.substring(7);
        const decodedToken = jwt.verify(token, process.env.JWT_SECRET!) as any;
        const userId = decodedToken.userId;

        // Get query parameters
        const url = new URL(request.url);
        const subject = url.searchParams.get('subject');
        const gradeLevel = url.searchParams.get('gradeLevel');
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '10');

        // Build query
        let query = `
            SELECT l.*, 
                   CASE WHEN up.status IS NOT NULL THEN up.status ELSE 'not_started' END as userStatus,
                   ISNULL(up.completionPercentage, 0) as completionPercentage,
                   ISNULL(up.score, 0) as score
            FROM Lessons l
            LEFT JOIN UserProgress up ON l.id = up.lessonId AND up.userId = @userId
            WHERE l.isActive = 1
        `;
        
        const params: any = { userId };

        if (subject) {
            query += ' AND l.subject = @subject';
            params.subject = subject;
        }

        if (gradeLevel) {
            query += ' AND l.gradeLevel = @gradeLevel';
            params.gradeLevel = parseInt(gradeLevel);
        }

        query += ' ORDER BY l.gradeLevel, l.subject, l.title';
        query += ' OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY';
        params.offset = (page - 1) * limit;
        params.limit = limit;

        const result = await pool.execute(query, params);

        // Get total count for pagination
        let countQuery = 'SELECT COUNT(*) as total FROM Lessons l WHERE l.isActive = 1';
        const countParams: any = {};
        
        if (subject) {
            countQuery += ' AND l.subject = @subject';
            countParams.subject = subject;
        }
        
        if (gradeLevel) {
            countQuery += ' AND l.gradeLevel = @gradeLevel';
            countParams.gradeLevel = parseInt(gradeLevel);
        }

        const countResult = await pool.execute(countQuery, countParams);
        const total = countResult.recordset[0].total;

        return {
            status: 200,
            jsonBody: {
                success: true,
                data: {
                    lessons: result.recordset,
                    pagination: {
                        page,
                        limit,
                        total,
                        totalPages: Math.ceil(total / limit)
                    }
                }
            }
        };

    } catch (error: any) {
        context.log('Error in getLessons function:', error);
        
        if (error.name === 'JsonWebTokenError') {
            return {
                status: 401,
                jsonBody: {
                    success: false,
                    error: 'Invalid or expired token'
                }
            };
        }

        return {
            status: 500,
            jsonBody: {
                success: false,
                error: 'Internal server error',
                message: error.message
            }
        };
    }
};

app.http('getLessons', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getLessons
});
