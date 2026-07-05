"use strict";
// Perception API Endpoint
// GET /api/grades/courses/{courseId}/perception — 3-layer intelligence output
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const db_1 = require("@shared/db");
const auth_1 = require("@shared/auth");
const gradeCalculationEngine_1 = require("../../../services/gradeCalculationEngine");
const perceptionEngine_1 = require("../../../services/perceptionEngine");
const errors_1 = require("@shared/errors");
/**
 * GET /api/grades/courses/{courseId}/perception
 * Returns 3-layer perception output: descriptive, interpretive, prescriptive
 */
async function getPerceptionHandler(request, context) {
    errors_1.Logger.info(context, 'getPerception - Request started');
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        const courseId = request.params.courseId;
        if (!userId || !courseId) {
            return { status: 400, jsonBody: { error: 'Missing courseId or userId' } };
        }
        const db = await (0, db_1.getDatabase)();
        // Verify course ownership
        const course = await db.request()
            .input('courseId', courseId)
            .input('userId', userId)
            .query('SELECT * FROM Courses WHERE id = @courseId AND userId = @userId');
        if (!course.recordset.length) {
            return { status: 404, jsonBody: { error: 'Course not found' } };
        }
        const courseData = course.recordset[0];
        // Get assessments and marks
        const assessments = await db.request()
            .input('courseId', courseId)
            .query('SELECT * FROM CourseAssessments WHERE courseId = @courseId');
        const marks = await db.request()
            .input('courseId', courseId)
            .input('userId', userId)
            .query('SELECT * FROM AssessmentMarks WHERE courseId = @courseId AND userId = @userId');
        // Calculate grade metrics using existing engine
        const gradeResult = gradeCalculationEngine_1.GradeCalculationEngine.calculateCourseGrades(courseData, assessments.recordset, marks.recordset);
        // Get last snapshot for trajectory comparison — non-fatal if table doesn't exist yet
        let previousAverage = null;
        try {
            const lastSnapshot = await db.request()
                .input('courseId', courseId)
                .input('userId', userId)
                .query(`
          SELECT TOP 1 currentAverage
          FROM GradeSnapshots
          WHERE courseId = @courseId
          ORDER BY snapshotDate DESC
        `);
            previousAverage = lastSnapshot.recordset.length > 0
                ? Number(lastSnapshot.recordset[0].currentAverage)
                : null;
        }
        catch {
            // GradeSnapshots table may not be provisioned — trajectory defaults to null
        }
        // Build remaining assessments list for perception engine
        const remainingAssessments = gradeResult.assessmentBreakdown
            .filter(a => a.marksPercentage === undefined)
            .map(a => ({ name: a.name, weight: a.weight }));
        // Compute target numeric
        const targetGrade = courseData.targetGrade
            ? letterToNumeric(courseData.targetGrade)
            : 70;
        // Build perception input
        const input = {
            currentAverage: gradeResult.currentAverage,
            accountedWeight: 100 - gradeResult.remainingWeight,
            remainingWeight: gradeResult.remainingWeight,
            projectedFinal: gradeResult.projectedFinalGrade,
            passProbability: gradeResult.passLikelihood,
            requiredForTarget: gradeResult.requiredScoreForTarget,
            targetGrade,
            previousAverage,
            remainingAssessments,
            educationLevel: courseData.educationLevel || null,
        };
        // Compute perception output
        const perception = perceptionEngine_1.PerceptionEngine.compute(input);
        // Save snapshot — non-fatal if table doesn't exist yet
        try {
            const snapshotId = require('uuid').v4();
            const now = new Date().toISOString();
            await db.request()
                .input('id', snapshotId)
                .input('courseId', courseId)
                .input('userId', userId)
                .input('currentAverage', gradeResult.currentAverage)
                .input('weightedAverage', gradeResult.weightedAverage)
                .input('projectedFinalGrade', gradeResult.projectedFinalGrade)
                .input('passLikelihood', gradeResult.passLikelihood)
                .input('snapshotDate', now)
                .query(`
          INSERT INTO GradeSnapshots
          (id, courseId, currentAverage, weightedAverage, projectedFinalGrade, passLikelihood, snapshotDate)
          VALUES (@id, @courseId, @currentAverage, @weightedAverage, @projectedFinalGrade, @passLikelihood, @snapshotDate)
        `);
        }
        catch {
            // Skip silently
        }
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: perception,
            },
        };
    }
    catch (error) {
        errors_1.Logger.error(context, 'getPerception failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
function letterToNumeric(letter) {
    const map = {
        'A': 90, 'A+': 95, 'B': 80, 'B+': 85,
        'C': 70, 'C+': 75, 'D': 60, 'D+': 65,
        'F': 0, 'E': 40,
    };
    return map[letter.toUpperCase()] || 70;
}
functions_1.app.http('gradePerception', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getPerceptionHandler,
    route: 'grades/courses/{courseId}/perception',
});
//# sourceMappingURL=index.js.map