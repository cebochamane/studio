"use strict";
// Wave 2: Assessment Marks API Endpoint
// Record and retrieve student marks for assessments
Object.defineProperty(exports, "__esModule", { value: true });
const uuid_1 = require("uuid");
const db_1 = require("@shared/db");
const auth_1 = require("@shared/auth");
const markFunction = async (context, req) => {
    const method = req.method;
    const path = context.bindingData?.path || '';
    const [, , courseId, , assessmentId, , markId] = path.split('/');
    let userId;
    try {
        userId = (0, auth_1.authenticateRequest)(req).userId;
    }
    catch {
        context.res = { status: 401, body: { error: 'Unauthorized' } };
        return;
    }
    try {
        if (!userId || !courseId || !assessmentId) {
            context.res = { status: 401, body: { error: 'Unauthorized' } };
            return;
        }
        const db = await (0, db_1.getDatabase)();
        // Verify course ownership
        const reqCourse = db.request();
        const course = await reqCourse
            .input('courseId', courseId)
            .input('userId', userId)
            .query('SELECT id FROM Courses WHERE id = @courseId AND userId = @userId');
        if (!course.recordset.length) {
            context.res = { status: 404, body: { error: 'Course not found' } };
            return;
        }
        // Verify assessment belongs to course
        const reqAsmt = db.request();
        const assessment = await reqAsmt
            .input('assessmentId', assessmentId)
            .input('courseId', courseId)
            .query('SELECT id FROM CourseAssessments WHERE id = @assessmentId AND courseId = @courseId');
        if (!assessment.recordset.length) {
            context.res = { status: 404, body: { error: 'Assessment not found' } };
            return;
        }
        // GET /api/courses/{courseId}/assessments/{assessmentId}/marks - Get marks for assessment
        if (method === 'GET' && !markId) {
            const reqMarks = db.request();
            const marks = await reqMarks
                .input('assessmentId', assessmentId)
                .input('userId', userId)
                .query('SELECT * FROM AssessmentMarks WHERE assessmentId = @assessmentId AND userId = @userId');
            context.res = { status: 200, body: marks.recordset[0] || null };
            return;
        }
        // POST /api/courses/{courseId}/assessments/{assessmentId}/marks - Record mark
        if (method === 'POST') {
            const body = req.body;
            if (body.marksObtained === undefined) {
                context.res = { status: 400, body: { error: 'marksObtained is required' } };
                return;
            }
            // Get assessment details for percentage calculation
            const reqDetails = db.request();
            const assessmentDetails = await reqDetails
                .input('assessmentId', assessmentId)
                .query('SELECT totalMarks FROM CourseAssessments WHERE id = @assessmentId');
            const totalMarks = assessmentDetails.recordset[0]?.totalMarks || 100;
            const marksPercentage = (body.marksObtained / totalMarks) * 100;
            // Check if mark already exists
            const reqExisting = db.request();
            const existingMark = await reqExisting
                .input('assessmentId', assessmentId)
                .input('userId', userId)
                .query('SELECT id FROM AssessmentMarks WHERE assessmentId = @assessmentId AND userId = @userId');
            const now = new Date();
            const markId = (0, uuid_1.v4)();
            if (existingMark.recordset.length) {
                // Update existing mark
                await db.request()
                    .input('assessmentId', assessmentId)
                    .input('userId', userId)
                    .input('marksObtained', body.marksObtained)
                    .input('marksPercentage', marksPercentage)
                    .input('feedback', body.feedback || null)
                    .input('submittedAt', body.submittedAt || now)
                    .input('updatedAt', now)
                    .query(`
            UPDATE AssessmentMarks
            SET marksObtained = @marksObtained, marksPercentage = @marksPercentage, 
                feedback = @feedback, submittedAt = @submittedAt, updatedAt = @updatedAt
            WHERE assessmentId = @assessmentId AND userId = @userId
          `);
                context.res = { status: 200, body: { message: 'Mark updated' } };
            }
            else {
                // Create new mark
                await db.request()
                    .input('id', markId)
                    .input('assessmentId', assessmentId)
                    .input('courseId', courseId)
                    .input('userId', userId)
                    .input('marksObtained', body.marksObtained)
                    .input('marksPercentage', marksPercentage)
                    .input('feedback', body.feedback || null)
                    .input('submittedAt', body.submittedAt || now)
                    .input('recordedAt', now)
                    .input('updatedAt', now)
                    .query(`
            INSERT INTO AssessmentMarks
            (id, assessmentId, courseId, userId, marksObtained, marksPercentage, feedback, submittedAt, recordedAt, updatedAt)
            VALUES (@id, @assessmentId, @courseId, @userId, @marksObtained, @marksPercentage, @feedback, @submittedAt, @recordedAt, @updatedAt)
          `);
                const newMark = {
                    id: markId,
                    assessmentId,
                    courseId,
                    userId,
                    marksObtained: body.marksObtained,
                    marksPercentage,
                    feedback: body.feedback,
                    submittedAt: body.submittedAt,
                    recordedAt: now,
                    updatedAt: now
                };
                context.res = { status: 201, body: newMark };
            }
            // Update assessment status to 'graded'
            const reqUpdate = db.request();
            await reqUpdate
                .input('assessmentId', assessmentId)
                .query("UPDATE CourseAssessments SET status = 'graded' WHERE id = @assessmentId");
            // Update course current average
            const reqCourseMarks = db.request();
            const courseMarks = await reqCourseMarks
                .input('courseId', courseId)
                .input('userId', userId)
                .query(`
          SELECT AVG(marksPercentage) as avgMarks FROM AssessmentMarks 
          WHERE courseId = @courseId AND userId = @userId AND marksPercentage IS NOT NULL
        `);
            const avgMarks = courseMarks.recordset[0]?.avgMarks || 0;
            const reqUpdateCourse = db.request();
            await reqUpdateCourse
                .input('courseId', courseId)
                .input('avgMarks', avgMarks)
                .query('UPDATE Courses SET currentAverage = @avgMarks WHERE id = @courseId');
            // Save GradeSnapshot for trajectory tracking (used by Perception Engine)
            const snapshotId = (0, uuid_1.v4)();
            const snapshotNow = new Date().toISOString();
            await db.request()
                .input('id', snapshotId)
                .input('courseId', courseId)
                .input('currentAverage', avgMarks)
                .input('weightedAverage', avgMarks)
                .input('projectedFinalGrade', avgMarks)
                .input('passLikelihood', avgMarks >= 50 ? 100 : (avgMarks / 50) * 100)
                .input('snapshotDate', snapshotNow)
                .query(`
          INSERT INTO GradeSnapshots
          (id, courseId, currentAverage, weightedAverage, projectedFinalGrade, passLikelihood, snapshotDate)
          VALUES (@id, @courseId, @currentAverage, @weightedAverage, @projectedFinalGrade, @passLikelihood, @snapshotDate)
        `);
            // Award XP for assessment graded (fire-and-forget, don't block response)
            awardXpForAssessment(userId, courseId, marksPercentage, context).catch(err => {
                context.log.warn('Failed to award XP for assessment:', err);
            });
            return;
        }
        // DELETE /api/courses/{courseId}/assessments/{assessmentId}/marks/{id} - Delete mark
        if (method === 'DELETE' && markId) {
            const mark = await db.request()
                .input('assessmentId', assessmentId)
                .input('userId', userId)
                .query('SELECT id FROM AssessmentMarks WHERE assessmentId = @assessmentId AND userId = @userId');
            if (!mark.recordset.length) {
                context.res = { status: 404, body: { error: 'Mark not found' } };
                return;
            }
            await db.request()
                .input('assessmentId', assessmentId)
                .input('userId', userId)
                .query('DELETE FROM AssessmentMarks WHERE assessmentId = @assessmentId AND userId = @userId');
            // Update assessment status back to pending
            await db.request()
                .input('assessmentId', assessmentId)
                .query('UPDATE CourseAssessments SET status = \'pending\' WHERE id = @assessmentId');
            context.res = { status: 200, body: { message: 'Mark deleted' } };
            return;
        }
        context.res = { status: 405, body: { error: 'Method not allowed' } };
    }
    catch (error) {
        context.log.error('Mark API error:', error);
        context.res = { status: 500, body: { error: 'Internal server error' } };
    }
};
/**
 * Award XP for assessment grading event
 * Calls the gamification endpoint to award academic XP
 */
async function awardXpForAssessment(userId, courseId, marksPercentage, context) {
    try {
        // Calculate XP based on performance (scaled by grade performance multiplier)
        let baseXP = 50;
        let multiplier = 1.0;
        if (marksPercentage >= 90) {
            multiplier = 2.0; // Distinction
        }
        else if (marksPercentage >= 75) {
            multiplier = 1.5; // Merit
        }
        else if (marksPercentage >= 60) {
            multiplier = 1.2; // Credit
        }
        else if (marksPercentage >= 50) {
            multiplier = 1.0; // Pass
        }
        else {
            multiplier = 0.8; // Below pass
        }
        const xpAmount = Math.round(baseXP * multiplier);
        // Call the gamification XP endpoint internally
        const baseUrl = process.env.FUNCTIONS_WORKER_RUNTIME === 'node'
            ? 'http://localhost:7071'
            : process.env.FUNCTION_APP_URL || 'http://localhost:7071';
        const response = await fetch(`${baseUrl}/api/gamification/xp`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': context.bindingData?.headers?.authorization || ''
            },
            body: JSON.stringify({
                activity: 'assessment_graded',
                amount: xpAmount,
                meta: {
                    courseId,
                    marksPercentage,
                    multiplier
                }
            })
        });
        if (!response.ok) {
            context.log.warn(`Failed to award XP: ${response.status} ${response.statusText}`);
        }
    }
    catch (error) {
        context.log.warn('Error awarding XP for assessment:', error);
        // Don't throw - XP award failure shouldn't break the mark recording flow
    }
}
exports.default = markFunction;
//# sourceMappingURL=index.js.map