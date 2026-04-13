import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { Pool } from '@azure/data-tables';

// Database connection
const pool = new Pool(process.env.AZURE_SQL_CONNECTION_STRING);

/**
 * Leaderboard Function
 * GET /api/leaderboard
 * Optional JWT authentication (returns personalized data if authenticated)
 */
export async function leaderboard(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log('Leaderboard function processed request');

    try {
        // Extract JWT token from Authorization header (optional)
        const authHeader = request.headers.get('authorization');
        let userId = null;
        
        if (authHeader && authHeader.startsWith('Bearer ')) {
            try {
                const token = authHeader.substring(7);
                const decodedToken = jwt.verify(token, process.env.JWT_SECRET!) as any;
                userId = decodedToken.userId;
            } catch (error) {
                // Token invalid, continue without authentication
            }
        }

        // Get query parameters
        const url = new URL(request.url);
        const page = parseInt(url.searchParams.get('page') || '1');
        const limit = parseInt(url.searchParams.get('limit') || '20');
        const school = url.searchParams.get('school');
        const gradeLevel = url.searchParams.get('gradeLevel');

        // Build query
        let query = `
            SELECT * FROM LeaderboardView
        `;
        
        const params: any = {};

        if (school) {
            query += ' WHERE school = @school';
            params.school = school;
        }

        if (gradeLevel) {
            query += school ? ' AND gradeLevel = @gradeLevel' : ' WHERE gradeLevel = @gradeLevel';
            params.gradeLevel = parseInt(gradeLevel);
        }

        query += ' ORDER BY totalPoints DESC';
        query += ' OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY';
        params.offset = (page - 1) * limit;
        params.limit = limit;

        const result = await pool.execute(query, params);

        // Get user's rank if authenticated
        let userRank = null;
        if (userId) {
            const rankResult = await pool.execute(`
                SELECT ROW_NUMBER() OVER (ORDER BY totalPoints DESC) as userRank
                FROM LeaderboardView 
                WHERE id = @userId
            `, { userId });
            
            if (rankResult.recordset.length > 0) {
                userRank = rankResult.recordset[0].userRank;
            }
        }

        // Get total count
        let countQuery = 'SELECT COUNT(*) as total FROM LeaderboardView';
        const countParams: any = {};
        
        if (school) {
            countQuery += ' WHERE school = @school';
            countParams.school = school;
        }
        
        if (gradeLevel) {
            countQuery += school ? ' AND gradeLevel = @gradeLevel' : ' WHERE gradeLevel = @gradeLevel';
            countParams.gradeLevel = parseInt(gradeLevel);
        }

        const countResult = await pool.execute(countQuery, countParams);
        const total = countResult.recordset[0].total;

        return {
            status: 200,
            jsonBody: {
                success: true,
                data: {
                    leaderboard: result.recordset,
                    userRank,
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
        context.log('Error in leaderboard function:', error);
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

app.http('leaderboard', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: leaderboard
});
