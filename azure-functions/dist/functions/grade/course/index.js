"use strict";
// Wave 2: Courses API Endpoint
// CRUD operations for course management
Object.defineProperty(exports, "__esModule", { value: true });
const uuid_1 = require("uuid");
const db_1 = require("@shared/db");
const gradeCalculationEngine_1 = require("../../../services/gradeCalculationEngine");
const auth_1 = require("@shared/auth");
const gradeAiEngineClient_1 = require("../../../services/gradeAiEngineClient");
const courseFunction = async (context, req) => {
    const method = req.method;
    const path = context.bindingData?.path || '';
    const [, , courseId] = path.split('/');
    let userId;
    try {
        userId = (0, auth_1.authenticateRequest)(req).userId;
    }
    catch {
        context.res = { status: 401, body: { error: 'Unauthorized' } };
        return;
    }
    try {
        if (!userId) {
            context.res = { status: 401, body: { error: 'Unauthorized' } };
            return;
        }
        const db = await (0, db_1.getDatabase)();
        const authorization = req.headers.get('Authorization') || req.headers.get('authorization') || undefined;
        // GET /api/courses - List all courses for user
        if (method === 'GET' && !courseId) {
            const req = db.request();
            const courses = await req.input('userId', userId).query('SELECT * FROM Courses WHERE userId = @userId ORDER BY updatedAt DESC');
            context.res = { status: 200, body: { success: true, data: courses.recordset } };
            return;
        }
        // GET /api/courses/{id} - Get single course with calculations
        if (method === 'GET' && courseId) {
            const req1 = db.request();
            const course = await req1
                .input('courseId', courseId)
                .input('userId', userId)
                .query('SELECT * FROM Courses WHERE id = @courseId AND userId = @userId');
            if (!course.recordset.length) {
                context.res = { status: 404, body: { error: 'Course not found' } };
                return;
            }
            // Get assessments and marks
            const req2 = db.request();
            const assessments = await req2
                .input('courseId', courseId)
                .query('SELECT * FROM CourseAssessments WHERE courseId = @courseId');
            const req3 = db.request();
            const marks = await req3
                .input('courseId', courseId)
                .input('userId', userId)
                .query(`
          SELECT am.* FROM AssessmentMarks am
          WHERE am.courseId = @courseId AND am.userId = @userId
        `);
            // Calculate grades using AI compute when configured, with local fallback.
            let gradeResult;
            if (gradeAiEngineClient_1.GradeAiEngineClient.isConfigured()) {
                const computePayload = gradeAiEngineClient_1.GradeAiEngineClient.toComputePayload(course.recordset[0], assessments.recordset, marks.recordset);
                const forecast = await gradeAiEngineClient_1.GradeAiEngineClient.forecast(computePayload, authorization);
                gradeResult = {
                    currentAverage: forecast.current_average,
                    weightedAverage: forecast.current_average,
                    projectedFinalGrade: forecast.projected_final,
                    remainingWeight: forecast.remaining_weight,
                    requiredScoreForTarget: forecast.required_average_for_target,
                    passLikelihood: (forecast.pass_probability || 0) * 100,
                    assessmentBreakdown: assessments.recordset.map((a) => {
                        const mark = marks.recordset.find((m) => m.assessmentId === a.id);
                        return {
                            assessmentId: a.id,
                            name: a.name,
                            type: a.assessmentType,
                            weight: a.weight,
                            marksObtained: mark?.marksObtained,
                            marksPercentage: mark?.marksPercentage,
                            status: mark ? 'graded' : a.status,
                            contributionToGrade: mark?.marksPercentage !== undefined ? (mark.marksPercentage * a.weight) / 100 : undefined
                        };
                    }),
                    isOnTrack: forecast.required_average_for_target !== null ? forecast.required_average_for_target <= 75 : true,
                    riskFactors: []
                };
            }
            else {
                gradeResult = gradeCalculationEngine_1.GradeCalculationEngine.calculateCourseGrades(course.recordset[0], assessments.recordset, marks.recordset);
            }
            context.res = {
                status: 200,
                body: {
                    success: true,
                    data: {
                        course: course.recordset[0],
                        grades: gradeResult
                    }
                }
            };
            return;
        }
        // POST /api/courses - Create new course
        if (method === 'POST') {
            const body = req.body;
            // For university: name + semester required. For high school: name only (semester optional).
            const isHighSchool = body.educationLevel === 'high_school';
            if (!body.name || (!isHighSchool && !body.semester)) {
                context.res = { status: 400, body: { error: 'Missing required fields' } };
                return;
            }
            const courseId = (0, uuid_1.v4)();
            const now = new Date();
            const semesterValue = body.semester || (isHighSchool ? (body.term || 'Annual') : null);
            await db.request()
                .input('id', courseId)
                .input('userId', userId)
                .input('name', body.name)
                .input('code', body.code || null)
                .input('lecturerName', body.lecturerName || null)
                .input('semester', semesterValue)
                .input('year', body.year || new Date().getFullYear())
                .input('credits', body.credits || null)
                .input('targetGrade', body.targetGrade || null)
                .input('educationLevel', body.educationLevel || null)
                .input('term', body.term || null)
                .input('status', 'active')
                .input('notes', body.notes || null)
                .input('createdAt', now)
                .input('updatedAt', now)
                .query(`
          INSERT INTO Courses 
          (id, userId, name, code, lecturerName, semester, year, credits, targetGrade, educationLevel, term, currentAverage, status, notes, createdAt, updatedAt)
          VALUES (@id, @userId, @name, @code, @lecturerName, @semester, @year, @credits, @targetGrade, @educationLevel, @term, 0, @status, @notes, @createdAt, @updatedAt)
        `);
            const newCourse = {
                id: courseId,
                userId,
                name: body.name,
                code: body.code,
                lecturerName: body.lecturerName,
                semester: semesterValue,
                year: body.year || new Date().getFullYear(),
                credits: body.credits,
                targetGrade: body.targetGrade,
                educationLevel: body.educationLevel,
                term: body.term,
                currentAverage: 0,
                status: 'active',
                notes: body.notes,
                createdAt: now,
                updatedAt: now
            };
            context.res = { status: 201, body: newCourse };
            return;
        }
        // PUT /api/courses/{id} - Update course
        if (method === 'PUT' && courseId) {
            const body = req.body;
            // Verify ownership
            const course = await db.request()
                .input('courseId', courseId)
                .input('userId', userId)
                .query('SELECT id FROM Courses WHERE id = @courseId AND userId = @userId');
            if (!course.recordset.length) {
                context.res = { status: 404, body: { error: 'Course not found' } };
                return;
            }
            const updates = [];
            const request = db.request();
            const now = new Date();
            if (body.name !== undefined) {
                updates.push('name = @name');
                request.input('name', body.name);
            }
            if (body.lecturerName !== undefined) {
                updates.push('lecturerName = @lecturerName');
                request.input('lecturerName', body.lecturerName);
            }
            if (body.targetGrade !== undefined) {
                updates.push('targetGrade = @targetGrade');
                request.input('targetGrade', body.targetGrade);
            }
            if (body.status !== undefined) {
                updates.push('status = @status');
                request.input('status', body.status);
            }
            if (body.notes !== undefined) {
                updates.push('notes = @notes');
                request.input('notes', body.notes);
            }
            if (body.educationLevel !== undefined) {
                updates.push('educationLevel = @educationLevel');
                request.input('educationLevel', body.educationLevel);
            }
            if (body.term !== undefined) {
                updates.push('term = @term');
                request.input('term', body.term);
            }
            if (body.semester !== undefined) {
                updates.push('semester = @semester');
                request.input('semester', body.semester);
            }
            if (updates.length === 0) {
                context.res = { status: 400, body: { error: 'No fields to update' } };
                return;
            }
            updates.push('updatedAt = @updatedAt');
            request.input('updatedAt', now);
            request.input('courseId', courseId);
            await request
                .input('userId', userId)
                .query(`
          UPDATE Courses 
          SET ${updates.join(', ')}
          WHERE id = @courseId AND userId = @userId
        `);
            context.res = { status: 200, body: { message: 'Course updated' } };
            return;
        }
        // DELETE /api/courses/{id} - Delete course
        if (method === 'DELETE' && courseId) {
            const course = await db.request()
                .input('courseId', courseId)
                .input('userId', userId)
                .query('SELECT id FROM Courses WHERE id = @courseId AND userId = @userId');
            if (!course.recordset.length) {
                context.res = { status: 404, body: { error: 'Course not found' } };
                return;
            }
            // Delete cascade: assessments, marks, risk flags, advice, notifications, snapshots
            await db.request()
                .input('courseId', courseId)
                .query('DELETE FROM CourseAssessments WHERE courseId = @courseId');
            await db.request()
                .input('courseId', courseId)
                .query('DELETE FROM Courses WHERE id = @courseId');
            context.res = { status: 200, body: { message: 'Course deleted' } };
            return;
        }
        context.res = { status: 405, body: { error: 'Method not allowed' } };
    }
    catch (error) {
        context.log.error('Course API error:', error);
        context.res = { status: 500, body: { error: 'Internal server error' } };
    }
};
exports.default = courseFunction;
//# sourceMappingURL=index.js.map