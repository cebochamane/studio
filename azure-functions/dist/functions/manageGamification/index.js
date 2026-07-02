"use strict";
/**
 * Azure Function for gamification (XP, badges, streaks)
 * Manages user points, badges, and study streaks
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
// XP thresholds for levels (every 500 XP is a new level)
const getLevel = (xp) => Math.floor(xp / 500) + 1;
/**
 * GET /api/gamification/streak
 * Get current study streak and stats
 */
async function getStreakHandler(request, context) {
    errors_1.Logger.info(context, 'getStreak - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        // Get streak info
        const streak = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)(`SELECT currentStreak, longestStreak, lastStudyDate FROM StudyStreaks WHERE userId = @userId`, { userId }), 'Get study streak');
        // Get total XP
        const xpResult = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)(`SELECT SUM(points) as totalXP FROM UserPoints WHERE userId = @userId`, { userId }), 'Get total XP');
        const totalXP = xpResult?.totalXP || 0;
        const level = getLevel(totalXP);
        const response = {
            userId,
            currentStreak: streak?.currentStreak || 0,
            longestStreak: streak?.longestStreak || 0,
            lastStudyDate: streak?.lastStudyDate || null,
            xp: totalXP,
            level
        };
        return {
            status: 200,
            jsonBody: { success: true, data: response }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'getStreak failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
/**
 * POST /api/gamification/xp
 * Award XP for an activity
 */
async function awardXPHandler(request, context) {
    errors_1.Logger.info(context, 'awardXP - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        const body = (await request.json());
        const { activity, amount, lectureId, meta } = body;
        if (!activity || !amount || amount <= 0) {
            throw new errors_1.ValidationError('Invalid request: activity and amount required');
        }
        // Define XP amounts by activity (can be overridden by `amount` in request).
        // Academic events scale with performance where applicable.
        // AI content completion scales with difficulty multiplier.
        const defaultXP = {
            lecture_upload: 100,
            lesson_complete: 150,
            study_session: 50,
            quiz_complete: 25,
            // Academic performance events — reinforce real grade signals
            assessment_graded: 50,
            grade_improved: 30,
            target_achieved: 200,
            // AI content completion events — scaled by difficulty multiplier
            flashcard_complete: 10,
            mock_exam_complete: 75,
            podcast_complete: 15,
        };
        // Apply difficulty multiplier for AI content activities
        const difficultyMultipliers = {
            easy: 1.0,
            medium: 1.2,
            hard: 1.5,
            exam: 2.0,
        };
        let xpAmount = amount || defaultXP[activity] || 50;
        // Apply difficulty multiplier if meta.difficulty is provided
        if (meta?.difficulty && typeof meta.difficulty === 'string') {
            const multiplier = difficultyMultipliers[meta.difficulty] || 1.0;
            xpAmount = Math.round(xpAmount * multiplier);
        }
        (0, monitoring_1.addBreadcrumb)(`Award ${xpAmount} XP for ${activity}`, { userId }, 'gamification');
        // Insert XP record
        const pointId = (0, uuid_1.v4)();
        await (0, retry_1.withRetry)(async () => (0, db_1.executeDb)(`INSERT INTO UserPoints (id, userId, points, pointsType, sourceId, createdAt)
           VALUES (@id, @userId, @points, @pointsType, @sourceId, @createdAt)`, {
            id: pointId,
            userId,
            points: xpAmount,
            pointsType: activity,
            sourceId: lectureId || null,
            createdAt: new Date().toISOString()
        }), { maxAttempts: 3 });
        // Update streak
        const today = new Date().toISOString().split('T')[0];
        const existingStreak = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryOneDb)(`SELECT currentStreak, longestStreak, lastStudyDate FROM StudyStreaks WHERE userId = @userId`, { userId }), 'Get streak info');
        if (existingStreak) {
            // Update existing streak
            const lastDate = existingStreak.lastStudyDate;
            const isNewDay = lastDate !== today;
            const wasYesterday = lastDate === new Date(Date.now() - 86400000).toISOString().split('T')[0];
            const newStreak = isNewDay ? (wasYesterday ? existingStreak.currentStreak + 1 : 1) : existingStreak.currentStreak;
            const newLongestStreak = Math.max(newStreak, existingStreak.longestStreak || 0);
            await (0, db_1.executeDb)(`UPDATE StudyStreaks SET currentStreak = @currentStreak, longestStreak = @longestStreak, lastStudyDate = @lastStudyDate, updatedAt = @updatedAt
         WHERE userId = @userId`, {
                userId,
                currentStreak: newStreak,
                longestStreak: newLongestStreak,
                lastStudyDate: today,
                updatedAt: new Date().toISOString()
            });
        }
        else {
            // Create new streak record
            const streakId = (0, uuid_1.v4)();
            await (0, db_1.executeDb)(`INSERT INTO StudyStreaks (id, userId, currentStreak, longestStreak, lastStudyDate, createdAt, updatedAt)
         VALUES (@id, @userId, @currentStreak, @longestStreak, @lastStudyDate, @createdAt, @updatedAt)`, {
                id: streakId,
                userId,
                currentStreak: 1,
                longestStreak: 1,
                lastStudyDate: today,
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString()
            });
        }
        // Get updated totals
        const xpResult = await (0, db_1.queryOneDb)(`SELECT SUM(points) as totalXP FROM UserPoints WHERE userId = @userId`, { userId });
        const totalXP = xpResult?.totalXP || 0;
        const level = getLevel(totalXP);
        errors_1.Logger.info(context, `XP awarded: ${xpAmount} for ${activity}`, { userId, level });
        (0, monitoring_1.captureMessage)(`User earned ${xpAmount} XP for ${activity}`, 'info');
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: {
                    xpAwarded: xpAmount,
                    totalXP,
                    level,
                    activity
                }
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'awardXP failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
/**
 * GET /api/gamification/leaderboard
 * Get top users by XP
 */
async function getLeaderboardHandler(request, context) {
    errors_1.Logger.info(context, 'getLeaderboard - Request started');
    (0, monitoring_1.initializeSentry)();
    try {
        const limit = parseInt(request.query.get('limit') || '10');
        const leaderboard = await (0, timeout_1.withDatabaseTimeout)(async () => (0, db_1.queryDb)(`SELECT TOP (@limit) 
            u.id, u.firstName, u.lastName,
            ISNULL(SUM(up.points), 0) as totalXP
           FROM Users u
           LEFT JOIN UserPoints up ON u.id = up.userId
           GROUP BY u.id, u.firstName, u.lastName
           ORDER BY totalXP DESC`, { limit }), 'Get leaderboard');
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: leaderboard
            }
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'getLeaderboard failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('getStreak', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getStreakHandler,
    route: 'gamification/streak'
});
functions_1.app.http('awardXP', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: awardXPHandler,
    route: 'gamification/xp'
});
functions_1.app.http('getLeaderboard', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getLeaderboardHandler,
    route: 'gamification/leaderboard'
});
//# sourceMappingURL=index.js.map