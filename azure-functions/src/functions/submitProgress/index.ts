import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { Pool } from '@azure/data-tables';
import jwt from 'jsonwebtoken';
import Joi from 'joi';

// Database connection
const pool = new Pool(process.env.AZURE_SQL_CONNECTION_STRING);

// Validation schema
const progressSchema = Joi.object({
    lessonId: Joi.string().required(),
    status: Joi.string().valid('not_started', 'in_progress', 'completed').required(),
    completionPercentage: Joi.number().min(0).max(100).optional(),
    score: Joi.number().min(0).max(100).optional(),
    timeSpent: Joi.number().min(0).optional()
});

/**
 * Submit Progress Function
 * POST /api/submitProgress
 * Requires JWT authentication
 */
export async function submitProgress(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log('SubmitProgress function processed request');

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

        const reqBody = await request.json();
        
        // Validate input
        const { error, value } = progressSchema.validate(reqBody);
        if (error) {
            return {
                status: 400,
                jsonBody: {
                    success: false,
                    error: 'Validation failed',
                    details: error.details
                }
            };
        }

        const { lessonId, status, completionPercentage, score, timeSpent } = value;

        // Check if progress record exists
        const existingProgress = await pool.execute(`
            SELECT id, status, completionPercentage, timeSpent
            FROM UserProgress 
            WHERE userId = @userId AND lessonId = @lessonId
        `, { userId, lessonId });

        let pointsEarned = 0;

        if (existingProgress.recordset.length > 0) {
            // Update existing progress
            const currentProgress = existingProgress.recordset[0];
            await pool.execute(`
                UPDATE UserProgress 
                SET status = @status, 
                    completionPercentage = @completionPercentage,
                    score = @score,
                    timeSpent = @timeSpent,
                    updatedAt = GETDATE()
                WHERE userId = @userId AND lessonId = @lessonId
            `, {
                userId,
                lessonId,
                status,
                completionPercentage: completionPercentage || currentProgress.completionPercentage,
                score: score || currentProgress.score,
                timeSpent: timeSpent || currentProgress.timeSpent
            });

            // Award points only if completing or improving
            if (status === 'completed' && currentProgress.status !== 'completed') {
                pointsEarned = 100; // Base completion points
            }
        } else {
            // Create new progress record
            await pool.execute(`
                INSERT INTO UserProgress (id, userId, lessonId, status, completionPercentage, score, timeSpent)
                VALUES (NEWID(), @userId, @lessonId, @status, @completionPercentage, @score, @timeSpent)
            `, {
                userId,
                lessonId,
                status,
                completionPercentage: completionPercentage || 0,
                score: score || 0,
                timeSpent: timeSpent || 0
            });

            if (status === 'in_progress') {
                pointsEarned = 10; // Starting a lesson
            }
        }

        // Award points if earned
        if (pointsEarned > 0) {
            await pool.execute(`
                INSERT INTO UserPoints (id, userId, points, pointsType, sourceId)
                VALUES (NEWID(), @userId, @points, @pointsType, @sourceId)
            `, {
                userId,
                points: pointsEarned,
                pointsType: status === 'completed' ? 'lesson_completion' : 'lesson_start',
                sourceId: lessonId
            });
        }

        // Update study streak
        if (status === 'completed') {
            await pool.execute(`
                UPDATE StudyStreaks 
                SET currentStreak = CASE 
                    WHEN lastStudyDate = DATEADD(day, -1, CAST(GETDATE() AS DATE)) THEN currentStreak + 1
                    WHEN lastStudyDate < DATEADD(day, -1, CAST(GETDATE() AS DATE)) THEN 1
                    ELSE currentStreak + 1
                END,
                longestStreak = CASE 
                    WHEN CASE 
                        WHEN lastStudyDate = DATEADD(day, -1, CAST(GETDATE() AS DATE)) THEN currentStreak + 1
                        WHEN lastStudyDate < DATEADD(day, -1, CAST(GETDATE() AS DATE)) THEN 1
                        ELSE currentStreak + 1
                    END > longestStreak THEN currentStreak + 1
                    ELSE longestStreak
                END,
                lastStudyDate = CAST(GETDATE() AS DATE),
                updatedAt = GETDATE()
                WHERE userId = @userId
            `, { userId });
        }

        return {
            status: 200,
            jsonBody: {
                success: true,
                message: 'Progress submitted successfully',
                data: {
                    pointsEarned,
                    totalPoints: await getUserTotalPoints(userId)
                }
            }
        };

    } catch (error: any) {
        context.log('Error in submitProgress function:', error);
        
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
}

// Helper function to get user's total points
async function getUserTotalPoints(userId: string): Promise<number> {
    const result = await pool.execute(`
        SELECT ISNULL(SUM(points), 0) as total
        FROM UserPoints 
        WHERE userId = @userId
    `, { userId });
    
    return result.recordset[0].total;
}

app.http('submitProgress', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: submitProgress
});
