"use strict";
// Wave 2: Course Assessments API Endpoint
// CRUD operations for assessments within courses
Object.defineProperty(exports, "__esModule", { value: true });
const uuid_1 = require("uuid");
const db_1 = require("@shared/db");
const auth_1 = require("@shared/auth");
const assessmentFunction = async (context, req) => {
    const method = req.method;
    const path = context.bindingData?.path || '';
    const [, , courseId, , assessmentId] = path.split('/');
    let userId;
    try {
        userId = (0, auth_1.authenticateRequest)(req).userId;
    }
    catch {
        context.res = { status: 401, body: { error: 'Unauthorized' } };
        return;
    }
    try {
        if (!userId || !courseId) {
            context.res = { status: 401, body: { error: 'Unauthorized' } };
            return;
        }
        const db = await (0, db_1.getDatabase)();
        // Verify course ownership
        const course = await db.request()
            .input('courseId', courseId)
            .input('userId', userId)
            .query('SELECT id FROM Courses WHERE id = @courseId AND userId = @userId');
        if (!course.recordset.length) {
            context.res = { status: 404, body: { error: 'Course not found' } };
            return;
        }
        // GET /api/courses/{courseId}/assessments - List assessments
        if (method === 'GET' && !assessmentId) {
            const assessments = await db.request()
                .input('courseId', courseId)
                .query('SELECT * FROM CourseAssessments WHERE courseId = @courseId ORDER BY dueDate ASC');
            context.res = { status: 200, body: assessments.recordset };
            return;
        }
        // GET /api/courses/{courseId}/assessments/{id} - Get single assessment
        if (method === 'GET' && assessmentId) {
            const assessment = await db.request()
                .input('assessmentId', assessmentId)
                .input('courseId', courseId)
                .query('SELECT * FROM CourseAssessments WHERE id = @assessmentId AND courseId = @courseId');
            if (!assessment.recordset.length) {
                context.res = { status: 404, body: { error: 'Assessment not found' } };
                return;
            }
            // Get marks for this assessment
            const marks = await db.request()
                .input('assessmentId', assessmentId)
                .query('SELECT userId, marksObtained, marksPercentage, feedback FROM AssessmentMarks WHERE assessmentId = @assessmentId');
            context.res = {
                status: 200,
                body: {
                    assessment: assessment.recordset[0],
                    marks: marks.recordset
                }
            };
            return;
        }
        // POST /api/courses/{courseId}/assessments - Create assessment
        if (method === 'POST') {
            const body = req.body;
            if (!body.name || !body.assessmentType || body.weight === undefined) {
                context.res = { status: 400, body: { error: 'Missing required fields' } };
                return;
            }
            const assessmentId = (0, uuid_1.v4)();
            const now = new Date();
            await db.request()
                .input('id', assessmentId)
                .input('courseId', courseId)
                .input('name', body.name)
                .input('assessmentType', body.assessmentType)
                .input('weight', body.weight)
                .input('dueDate', body.dueDate || null)
                .input('totalMarks', body.totalMarks || null)
                .input('description', body.description || null)
                .input('createdAt', now)
                .input('updatedAt', now)
                .query(`
          INSERT INTO CourseAssessments 
          (id, courseId, name, assessmentType, weight, dueDate, totalMarks, description, status, createdAt, updatedAt)
          VALUES (@id, @courseId, @name, @assessmentType, @weight, @dueDate, @totalMarks, @description, 'pending', @createdAt, @updatedAt)
        `);
            const newAssessment = {
                id: assessmentId,
                courseId,
                name: body.name,
                assessmentType: body.assessmentType,
                weight: body.weight,
                dueDate: body.dueDate,
                totalMarks: body.totalMarks,
                description: body.description,
                status: 'pending',
                createdAt: now,
                updatedAt: now
            };
            context.res = { status: 201, body: newAssessment };
            return;
        }
        // PUT /api/courses/{courseId}/assessments/{id} - Update assessment
        if (method === 'PUT' && assessmentId) {
            const body = req.body;
            const assessment = await db.request()
                .input('assessmentId', assessmentId)
                .input('courseId', courseId)
                .query('SELECT id FROM CourseAssessments WHERE id = @assessmentId AND courseId = @courseId');
            if (!assessment.recordset.length) {
                context.res = { status: 404, body: { error: 'Assessment not found' } };
                return;
            }
            const updates = [];
            const request = db.request();
            const now = new Date();
            if (body.name !== undefined) {
                updates.push('name = @name');
                request.input('name', body.name);
            }
            if (body.weight !== undefined) {
                updates.push('weight = @weight');
                request.input('weight', body.weight);
            }
            if (body.dueDate !== undefined) {
                updates.push('dueDate = @dueDate');
                request.input('dueDate', body.dueDate);
            }
            if (body.totalMarks !== undefined) {
                updates.push('totalMarks = @totalMarks');
                request.input('totalMarks', body.totalMarks);
            }
            if (body.description !== undefined) {
                updates.push('description = @description');
                request.input('description', body.description);
            }
            if (updates.length === 0) {
                context.res = { status: 400, body: { error: 'No fields to update' } };
                return;
            }
            updates.push('updatedAt = @updatedAt');
            request.input('updatedAt', now);
            request.input('assessmentId', assessmentId);
            request.input('courseId', courseId);
            await request.query(`
        UPDATE CourseAssessments 
        SET ${updates.join(', ')}
        WHERE id = @assessmentId AND courseId = @courseId
      `);
            context.res = { status: 200, body: { message: 'Assessment updated' } };
            return;
        }
        // DELETE /api/courses/{courseId}/assessments/{id} - Delete assessment
        if (method === 'DELETE' && assessmentId) {
            const assessment = await db.request()
                .input('assessmentId', assessmentId)
                .input('courseId', courseId)
                .query('SELECT id FROM CourseAssessments WHERE id = @assessmentId AND courseId = @courseId');
            if (!assessment.recordset.length) {
                context.res = { status: 404, body: { error: 'Assessment not found' } };
                return;
            }
            // Delete assessment and cascade marks
            await db.request()
                .input('assessmentId', assessmentId)
                .query('DELETE FROM AssessmentMarks WHERE assessmentId = @assessmentId');
            await db.request()
                .input('assessmentId', assessmentId)
                .query('DELETE FROM CourseAssessments WHERE id = @assessmentId');
            context.res = { status: 200, body: { message: 'Assessment deleted' } };
            return;
        }
        context.res = { status: 405, body: { error: 'Method not allowed' } };
    }
    catch (error) {
        context.log.error('Assessment API error:', error);
        context.res = { status: 500, body: { error: 'Internal server error' } };
    }
};
exports.default = assessmentFunction;
//# sourceMappingURL=index.js.map