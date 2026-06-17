// APS Intelligence API
// GET  /api/aps             — current + projected APS for user
// GET  /api/aps/requirements — list university APS requirements
// POST /api/aps/target      — set target APS (stored in APSSnapshots)

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { queryDb, queryOneDb, executeDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { APSEngine, APSSubject, AdmissionRequirement } from '../../services/apsCalculationEngine';

/**
 * GET /api/aps
 * Returns current APS based on user's course averages.
 */
async function getAPSHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'getAPS - Request started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (!userId) {
      return { status: 400, jsonBody: { error: 'Missing userId' } };
    }

    // Get user's education level
    const user = await queryOneDb<{ educationLevel: string | null }>(
      'SELECT educationLevel FROM Users WHERE id = @userId',
      { userId }
    );

    if (!user || user.educationLevel !== 'high_school') {
      return { status: 200, jsonBody: { success: true, data: { aps: null, message: 'APS is available for high school learners.' } } };
    }

    // Get all courses (subjects) for this user
    const courses = await queryDb<{ id: string; name: string; educationLevel: string | null }>(
      'SELECT id, name, educationLevel FROM Courses WHERE userId = @userId',
      { userId }
    );

    if (courses.length === 0) {
      return {
        status: 200,
        jsonBody: { success: true, data: { aps: APSEngine.calculateAPS([]), subjects: [], projection: null, latestSnapshot: null } },
      };
    }

    // Calculate average for each subject
    const subjectMarks: APSSubject[] = [];

    for (const course of courses) {
      const assessments = await queryDb<any>(
        'SELECT * FROM CourseAssessments WHERE courseId = @courseId',
        { courseId: course.id }
      );
      const marks = await queryDb<any>(
        'SELECT * FROM AssessmentMarks WHERE courseId = @courseId AND userId = @userId',
        { courseId: course.id, userId }
      );

      // Calculate weighted average for this subject
      const graded = assessments.filter(a =>
        marks.some(m => m.assessmentId === a.id)
      );

      if (graded.length > 0) {
        let totalWeight = 0;
        let weightedSum = 0;

        for (const a of graded) {
          const mark = marks.find(m => m.assessmentId === a.id);
          if (mark?.marksPercentage !== undefined && mark?.marksPercentage !== null) {
            weightedSum += mark.marksPercentage * a.weight;
            totalWeight += a.weight;
          }
        }

        if (totalWeight > 0) {
          subjectMarks.push({
            subject: course.name,
            percentage: weightedSum / totalWeight,
          });
        }
      }
    }

    const apsResult = APSEngine.calculateAPS(subjectMarks);
    const projection = APSEngine.getProjectedAPS(subjectMarks);

    // Get latest APS snapshot
    const latestSnapshot = await queryOneDb<any>(
      'SELECT TOP 1 * FROM APSSnapshots WHERE userId = @userId ORDER BY snapshotDate DESC, createdAt DESC',
      { userId }
    );

    // Save new snapshot
    const today = new Date().toISOString().split('T')[0];
    await executeDb(
      `INSERT INTO APSSnapshots (id, userId, currentAPS, projectedAPS, targetAPS, subjectCount, snapshotDate, createdAt)
       VALUES (@id, @userId, @currentAPS, @projectedAPS, @targetAPS, @subjectCount, @snapshotDate, @createdAt)`,
      {
        id: uuidv4(),
        userId,
        currentAPS: projection.currentAPS,
        projectedAPS: projection.projectedAPS,
        targetAPS: latestSnapshot?.targetAPS ?? null,
        subjectCount: subjectMarks.length,
        snapshotDate: today,
        createdAt: new Date().toISOString(),
      }
    );

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          aps: apsResult,
          subjects: subjectMarks,
          projection,
          latestSnapshot,
        },
      },
    };
  } catch (error) {
    Logger.error(context, 'getAPS failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

/**
 * GET /api/aps/requirements
 * Returns list of university APS requirements.
 */
async function getAPSRequirementsHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'getAPSRequirements - Request started');

  try {
    authenticateRequest(request);

    const requirements = await queryDb<AdmissionRequirement>(
      'SELECT institutionName, programmeName, minAPS, minMaths, minEnglish, minScience FROM APSRequirements ORDER BY institutionName, programmeName'
    );

    return {
      status: 200,
      jsonBody: { success: true, data: requirements },
    };
  } catch (error) {
    Logger.error(context, 'getAPSRequirements failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

/**
 * POST /api/aps/target
 * Set a target APS for the user.
 */
async function setAPSTargetHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'setAPSTarget - Request started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (!userId) {
      return { status: 400, jsonBody: { error: 'Missing userId' } };
    }

    const body = (await request.json()) as { targetAPS: number };
    if (body.targetAPS === undefined || body.targetAPS === null) {
      throw new ValidationError('targetAPS is required');
    }

    const targetAPS = Number(body.targetAPS);
    if (isNaN(targetAPS) || targetAPS < 0 || targetAPS > 49) {
      throw new ValidationError('targetAPS must be between 0 and 49');
    }

    // Store target in the latest snapshot (or create a placeholder)
    const latest = await queryOneDb<{ id: string }>(
      'SELECT TOP 1 id FROM APSSnapshots WHERE userId = @userId ORDER BY snapshotDate DESC, createdAt DESC',
      { userId }
    );

    if (latest) {
      await executeDb(
        'UPDATE APSSnapshots SET targetAPS = @targetAPS WHERE id = @id',
        { targetAPS, id: latest.id }
      );
    } else {
      // Create a placeholder snapshot with just the target
      const today = new Date().toISOString().split('T')[0];
      await executeDb(
        `INSERT INTO APSSnapshots (id, userId, currentAPS, projectedAPS, targetAPS, subjectCount, snapshotDate, createdAt)
         VALUES (@id, @userId, 0, 0, @targetAPS, 0, @snapshotDate, @createdAt)`,
        {
          id: uuidv4(),
          userId,
          targetAPS,
          snapshotDate: today,
          createdAt: new Date().toISOString(),
        }
      );
    }

    return {
      status: 200,
      jsonBody: { success: true, data: { targetAPS } },
    };
  } catch (error) {
    Logger.error(context, 'setAPSTarget failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('getAPS', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getAPSHandler,
  route: 'aps',
});

app.http('getAPSRequirements', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getAPSRequirementsHandler,
  route: 'aps/requirements',
});

app.http('setAPSTarget', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: setAPSTargetHandler,
  route: 'aps/target',
});
