/**
 * Azure Function for gamification (XP, badges, streaks)
 * Manages user points, badges, and study streaks
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { Logger, handleError, ValidationError, NotFoundError } from '@shared/errors';
import { authenticateRequest } from '@shared/auth';
import { initializeSentry, captureMessage, addBreadcrumb } from '@shared/monitoring';
import { withRetry } from '@shared/retry';
import { withDatabaseTimeout } from '@shared/timeout';
import { v4 as uuidv4 } from 'uuid';

interface AwardXPRequest {
  lectureId?: string;
  activity: 'lecture_upload' | 'lesson_complete' | 'study_session' | 'quiz_complete';
  amount: number;
}

interface StreakResponse {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastStudyDate: string | null;
  xp: number;
  level: number;
}

// XP thresholds for levels (every 500 XP is a new level)
const getLevel = (xp: number): number => Math.floor(xp / 500) + 1;

/**
 * GET /api/gamification/streak
 * Get current study streak and stats
 */
async function getStreakHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'getStreak - Request started');

  initializeSentry();

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    // Get streak info
    const streak = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          `SELECT currentStreak, longestStreak, lastStudyDate FROM StudyStreaks WHERE userId = @userId`,
          { userId }
        ),
      'Get study streak'
    ) as { currentStreak: number; longestStreak: number; lastStudyDate: string } | undefined;

    // Get total XP
    const xpResult = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          `SELECT SUM(points) as totalXP FROM UserPoints WHERE userId = @userId`,
          { userId }
        ),
      'Get total XP'
    ) as { totalXP: number } | undefined;

    const totalXP = xpResult?.totalXP || 0;
    const level = getLevel(totalXP);

    const response: StreakResponse = {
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
  } catch (error) {
    Logger.error(context, 'getStreak failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

/**
 * POST /api/gamification/xp
 * Award XP for an activity
 */
async function awardXPHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'awardXP - Request started');

  initializeSentry();

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    const body = (await request.json()) as AwardXPRequest;
    const { activity, amount, lectureId } = body;

    if (!activity || !amount || amount <= 0) {
      throw new ValidationError('Invalid request: activity and amount required');
    }

    // Define XP amounts by activity (can be overridden)
    const defaultXP: Record<string, number> = {
      lecture_upload: 100,
      lesson_complete: 150,
      study_session: 50,
      quiz_complete: 75
    };

    const xpAmount = amount || defaultXP[activity] || 50;

    addBreadcrumb(`Award ${xpAmount} XP for ${activity}`, { userId }, 'gamification');

    // Insert XP record
    const pointId = uuidv4();
    await withRetry(
      async () =>
        executeDb(
          `INSERT INTO UserPoints (id, userId, points, pointsType, sourceId, createdAt)
           VALUES (@id, @userId, @points, @pointsType, @sourceId, @createdAt)`,
          {
            id: pointId,
            userId,
            points: xpAmount,
            pointsType: activity,
            sourceId: lectureId || null,
            createdAt: new Date().toISOString()
          }
        ),
      { maxAttempts: 3 }
    );

    // Update streak
    const today = new Date().toISOString().split('T')[0];
    const existingStreak = await withDatabaseTimeout(
      async () =>
        queryOneDb(
          `SELECT currentStreak, longestStreak, lastStudyDate FROM StudyStreaks WHERE userId = @userId`,
          { userId }
        ),
      'Get streak info'
    ) as { currentStreak: number; longestStreak: number; lastStudyDate: string } | undefined;

    if (existingStreak) {
      // Update existing streak
      const lastDate = existingStreak.lastStudyDate;
      const isNewDay = lastDate !== today;
      const wasYesterday = lastDate === new Date(Date.now() - 86400000).toISOString().split('T')[0];

      const newStreak = isNewDay ? (wasYesterday ? existingStreak.currentStreak + 1 : 1) : existingStreak.currentStreak;
      const newLongestStreak = Math.max(newStreak, existingStreak.longestStreak || 0);

      await executeDb(
        `UPDATE StudyStreaks SET currentStreak = @currentStreak, longestStreak = @longestStreak, lastStudyDate = @lastStudyDate, updatedAt = @updatedAt
         WHERE userId = @userId`,
        {
          userId,
          currentStreak: newStreak,
          longestStreak: newLongestStreak,
          lastStudyDate: today,
          updatedAt: new Date().toISOString()
        }
      );
    } else {
      // Create new streak record
      const streakId = uuidv4();
      await executeDb(
        `INSERT INTO StudyStreaks (id, userId, currentStreak, longestStreak, lastStudyDate, createdAt, updatedAt)
         VALUES (@id, @userId, @currentStreak, @longestStreak, @lastStudyDate, @createdAt, @updatedAt)`,
        {
          id: streakId,
          userId,
          currentStreak: 1,
          longestStreak: 1,
          lastStudyDate: today,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        }
      );
    }

    // Get updated totals
    const xpResult = await queryOneDb(
      `SELECT SUM(points) as totalXP FROM UserPoints WHERE userId = @userId`,
      { userId }
    ) as { totalXP: number } | undefined;

    const totalXP = xpResult?.totalXP || 0;
    const level = getLevel(totalXP);

    Logger.info(context, `XP awarded: ${xpAmount} for ${activity}`, { userId, level });
    captureMessage(`User earned ${xpAmount} XP for ${activity}`, 'info');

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
  } catch (error) {
    Logger.error(context, 'awardXP failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

/**
 * GET /api/gamification/leaderboard
 * Get top users by XP
 */
async function getLeaderboardHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'getLeaderboard - Request started');

  initializeSentry();

  try {
    const limit = parseInt(request.query.get('limit') || '10');

    const leaderboard = await withDatabaseTimeout(
      async () =>
        queryDb(
          `SELECT TOP (@limit) 
            u.id, u.firstName, u.lastName,
            ISNULL(SUM(up.points), 0) as totalXP
           FROM Users u
           LEFT JOIN UserPoints up ON u.id = up.userId
           GROUP BY u.id, u.firstName, u.lastName
           ORDER BY totalXP DESC`,
          { limit }
        ),
      'Get leaderboard'
    );

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: leaderboard
      }
    };
  } catch (error) {
    Logger.error(context, 'getLeaderboard failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('getStreak', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getStreakHandler,
  route: 'gamification/streak'
});

app.http('awardXP', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: awardXPHandler,
  route: 'gamification/xp'
});

app.http('getLeaderboard', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getLeaderboardHandler,
  route: 'gamification/leaderboard'
});
