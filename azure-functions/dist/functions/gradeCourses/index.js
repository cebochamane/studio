"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const db_1 = require("@shared/db");
const auth_1 = require("@shared/auth");
const courseOutlineParser_1 = require("../../services/courseOutlineParser");
const gradeAiEngineClient_1 = require("../../services/gradeAiEngineClient");
const claudeOutlineParser_1 = require("../../services/claudeOutlineParser");
const gradeCalculationEngine_1 = require("../../services/gradeCalculationEngine");
// ── List courses ──────────────────────────────────────────────────────────────
async function listCoursesHandler(req, ctx) {
    let userId;
    try {
        userId = (0, auth_1.authenticateRequest)(req).userId;
    }
    catch {
        return { status: 401, jsonBody: { error: 'Unauthorized' } };
    }
    try {
        const db = await (0, db_1.getDatabase)();
        const result = await db.request()
            .input('userId', userId)
            .query('SELECT * FROM Courses WHERE userId = @userId ORDER BY updatedAt DESC');
        return { status: 200, jsonBody: { success: true, data: result.recordset } };
    }
    catch (err) {
        ctx.error('listCourses failed', err);
        return { status: 500, jsonBody: { success: false, error: 'Failed to load courses' } };
    }
}
// ── Upload & parse a course outline ──────────────────────────────────────────
async function uploadOutlineHandler(req, ctx) {
    let userId;
    try {
        userId = (0, auth_1.authenticateRequest)(req).userId;
    }
    catch {
        return { status: 401, jsonBody: { error: 'Unauthorized' } };
    }
    let body;
    try {
        body = await req.json();
    }
    catch {
        return { status: 400, jsonBody: { error: 'Invalid JSON body' } };
    }
    if (!body?.content || !body?.moduleName) {
        return { status: 400, jsonBody: { error: 'content and moduleName are required' } };
    }
    const authorization = req.headers.get('Authorization') || req.headers.get('authorization') || undefined;
    let parsed;
    try {
        if (gradeAiEngineClient_1.GradeAiEngineClient.isConfigured()) {
            const correlationId = req.headers.get('x-correlation-id') || (0, uuid_1.v4)();
            const aiParsed = await gradeAiEngineClient_1.GradeAiEngineClient.parseOutline({
                module_name: body.moduleName,
                text: body.content,
                semester: body.semester,
                credits: body.credits ? Number(body.credits) : undefined,
                lecturer_name: body.lecturerName,
                target_grade: body.targetGrade ? Number(body.targetGrade) : undefined,
            }, authorization, userId, correlationId);
            parsed = {
                courseName: aiParsed.course?.module_name || body.moduleName,
                courseCode: body.courseCode,
                lecturer: aiParsed.course?.lecturer_name || body.lecturerName,
                semester: aiParsed.course?.semester || body.semester || 'Semester 1',
                year: new Date().getFullYear(),
                credits: aiParsed.course?.credits || (body.credits ? Number(body.credits) : null),
                targetGrade: body.targetGrade ? Number(body.targetGrade) : 50,
                assessments: (aiParsed.assessments || []).map((a) => ({
                    name: a.name,
                    type: a.assessment_type || 'other',
                    weight: a.weighting,
                    dueDate: a.due_date,
                })),
            };
        }
        else if (claudeOutlineParser_1.ClaudeOutlineParser.isConfigured()) {
            const claudeParsed = await claudeOutlineParser_1.ClaudeOutlineParser.parseOutline(body.content, {
                moduleName: body.moduleName,
                courseCode: body.courseCode,
                semester: body.semester,
                lecturerName: body.lecturerName,
                credits: body.credits ? Number(body.credits) : undefined,
            });
            parsed = {
                ...claudeParsed,
                courseCode: claudeParsed.courseCode || body.courseCode || null,
                targetGrade: body.targetGrade ? Number(body.targetGrade) : 50,
            };
        }
        else {
            parsed = courseOutlineParser_1.CourseOutlineParser.parseText(body.content);
            parsed.courseName = parsed.courseName || body.moduleName;
            parsed.targetGrade = body.targetGrade ? Number(body.targetGrade) : 50;
            parsed.semester = parsed.semester || body.semester || 'Semester 1';
            parsed.lecturer = parsed.lecturer || body.lecturerName || null;
            parsed.credits = body.credits ? Number(body.credits) : null;
        }
        const validation = courseOutlineParser_1.CourseOutlineParser.validate(parsed);
        if (!validation.valid) {
            return { status: 400, jsonBody: { error: 'Invalid course outline', details: validation.errors } };
        }
        const db = await (0, db_1.getDatabase)();
        const courseId = (0, uuid_1.v4)();
        const outlineId = (0, uuid_1.v4)();
        const now = new Date();
        await db.request()
            .input('id', courseId)
            .input('userId', userId)
            .input('name', parsed.courseName)
            .input('code', parsed.courseCode || null)
            .input('lecturerName', (parsed.lecturer?.trim().length ?? 0) > 1 ? parsed.lecturer.trim() : null)
            .input('semester', parsed.semester)
            .input('year', parsed.year || now.getFullYear())
            .input('credits', parsed.credits || null)
            .input('targetGrade', String(parsed.targetGrade || 50))
            .input('status', 'active')
            .input('now', now)
            .query(`
      INSERT INTO Courses (id, userId, name, code, lecturerName, semester, year, credits, targetGrade, currentAverage, status, createdAt, updatedAt)
      VALUES (@id, @userId, @name, @code, @lecturerName, @semester, @year, @credits, @targetGrade, 0, @status, @now, @now)
    `);
        await db.request()
            .input('id', outlineId)
            .input('courseId', courseId)
            .input('sourceType', 'text_input')
            .input('sourceFileName', `${parsed.courseName}.txt`)
            .input('parsedJson', JSON.stringify(parsed))
            .input('now', now)
            .query(`
      INSERT INTO CourseOutlines (id, courseId, sourceType, sourceFileName, parsedJson, parseStatus, createdAt, updatedAt)
      VALUES (@id, @courseId, @sourceType, @sourceFileName, @parsedJson, 'parsed', @now, @now)
    `);
        for (const assessment of parsed.assessments || []) {
            await db.request()
                .input('id', (0, uuid_1.v4)())
                .input('courseId', courseId)
                .input('name', assessment.name)
                .input('type', assessment.type || 'other')
                .input('weight', assessment.weight || 0)
                .input('dueDate', assessment.dueDate ? new Date(assessment.dueDate) : null)
                .input('now', now)
                .query(`
        INSERT INTO CourseAssessments (id, courseId, name, assessmentType, weight, dueDate, status, createdAt, updatedAt)
        VALUES (@id, @courseId, @name, @type, @weight, @dueDate, 'pending', @now, @now)
      `);
        }
        return {
            status: 201,
            jsonBody: {
                success: true,
                data: {
                    courseId,
                    courseName: parsed.courseName,
                    assessmentsCreated: (parsed.assessments || []).length,
                },
            },
        };
    }
    catch (err) {
        ctx.error('uploadOutline failed', err);
        return { status: 500, jsonBody: { success: false, error: err?.message || 'Failed to import course outline' } };
    }
}
// ── Get single course with grade breakdown ────────────────────────────────────
async function getCourseHandler(req, ctx) {
    let userId;
    try {
        userId = (0, auth_1.authenticateRequest)(req).userId;
    }
    catch {
        return { status: 401, jsonBody: { error: 'Unauthorized' } };
    }
    try {
        const courseId = req.params.courseId;
        const db = await (0, db_1.getDatabase)();
        const courseResult = await db.request()
            .input('courseId', courseId)
            .input('userId', userId)
            .query('SELECT * FROM Courses WHERE id = @courseId AND userId = @userId');
        if (!courseResult.recordset.length) {
            return { status: 404, jsonBody: { error: 'Course not found' } };
        }
        const assessmentsResult = await db.request()
            .input('courseId', courseId)
            .query('SELECT * FROM CourseAssessments WHERE courseId = @courseId ORDER BY dueDate ASC');
        const marksResult = await db.request()
            .input('courseId', courseId)
            .input('userId', userId)
            .query('SELECT * FROM AssessmentMarks WHERE courseId = @courseId AND userId = @userId');
        const course = courseResult.recordset[0];
        const assessments = assessmentsResult.recordset;
        const marks = marksResult.recordset;
        const grades = gradeCalculationEngine_1.GradeCalculationEngine.calculateCourseGrades(course, assessments, marks);
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: { course, assessments, grades },
            },
        };
    }
    catch (err) {
        ctx.error('getCourse failed', err);
        return { status: 500, jsonBody: { success: false, error: 'Failed to load course' } };
    }
}
// ── Record a mark ─────────────────────────────────────────────────────────────
async function recordMarkHandler(req, ctx) {
    let userId;
    try {
        userId = (0, auth_1.authenticateRequest)(req).userId;
    }
    catch {
        return { status: 401, jsonBody: { error: 'Unauthorized' } };
    }
    try {
        const { courseId, assessmentId } = req.params;
        const body = await req.json();
        const { score, maxScore = 100 } = body;
        if (score == null)
            return { status: 400, jsonBody: { error: 'score is required' } };
        const db = await (0, db_1.getDatabase)();
        const percentage = (Number(score) / Number(maxScore)) * 100;
        const now = new Date();
        const markId = (0, uuid_1.v4)();
        await db.request()
            .input('assessmentId', assessmentId)
            .input('userId', userId)
            .query('DELETE FROM AssessmentMarks WHERE assessmentId = @assessmentId AND userId = @userId');
        await db.request()
            .input('id', markId)
            .input('courseId', courseId)
            .input('assessmentId', assessmentId)
            .input('userId', userId)
            .input('marksObtained', Number(score))
            .input('marksPercentage', percentage)
            .input('now', now)
            .query(`
        INSERT INTO AssessmentMarks (id, courseId, assessmentId, userId, marksObtained, marksPercentage, recordedAt, updatedAt)
        VALUES (@id, @courseId, @assessmentId, @userId, @marksObtained, @marksPercentage, @now, @now)
      `);
        // Recalculate weighted currentAverage from all graded assessments and write it back
        await db.request()
            .input('courseId', courseId)
            .input('userId', userId)
            .input('now', now)
            .query(`
        UPDATE Courses
        SET currentAverage = (
          SELECT ISNULL(
            SUM(am.marksPercentage * ca.weight / 100.0)
              / NULLIF(SUM(ca.weight) / 100.0, 0),
            0
          )
          FROM CourseAssessments ca
          INNER JOIN AssessmentMarks am
            ON ca.id = am.assessmentId AND am.userId = @userId
          WHERE ca.courseId = @courseId
        ),
        updatedAt = @now
        WHERE id = @courseId AND userId = @userId
      `);
        return { status: 200, jsonBody: { success: true } };
    }
    catch (err) {
        ctx.error('recordMark failed', err);
        return { status: 500, jsonBody: { success: false, error: 'Failed to save mark' } };
    }
}
// ── Delete a course ───────────────────────────────────────────────────────────
async function deleteCourseHandler(req, ctx) {
    let userId;
    try { userId = (0, auth_1.authenticateRequest)(req).userId; }
    catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }
    try {
        const courseId = req.params.courseId;
        const db = await (0, db_1.getDatabase)();
        const check = await db.request()
            .input('courseId', courseId)
            .input('userId', userId)
            .query('SELECT id FROM Courses WHERE id = @courseId AND userId = @userId');
        if (!check.recordset.length) {
            return { status: 404, jsonBody: { error: 'Course not found' } };
        }
        await db.request().input('courseId', courseId).query('DELETE FROM AssessmentMarks WHERE courseId = @courseId');
        await db.request().input('courseId', courseId).query('DELETE FROM CourseAssessments WHERE courseId = @courseId');
        await db.request().input('courseId', courseId).query('DELETE FROM CourseOutlines WHERE courseId = @courseId');
        await db.request().input('courseId', courseId).query('DELETE FROM Courses WHERE id = @courseId');
        return { status: 200, jsonBody: { success: true } };
    }
    catch (err) {
        ctx.error('deleteCourse failed', err);
        return { status: 500, jsonBody: { success: false, error: 'Failed to delete course' } };
    }
}
// ── Add a new assessment to an existing course ────────────────────────────────
async function addAssessmentHandler(req, ctx) {
    let userId;
    try { userId = (0, auth_1.authenticateRequest)(req).userId; }
    catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }
    try {
        const { courseId } = req.params;
        const body = await req.json();
        const { name, assessmentType = 'assignment', weight } = body;
        if (!name?.trim()) return { status: 400, jsonBody: { error: 'name is required' } };
        if (weight == null || isNaN(Number(weight))) return { status: 400, jsonBody: { error: 'weight is required' } };
        const db = await (0, db_1.getDatabase)();
        const courseCheck = await db.request()
            .input('courseId', courseId)
            .input('userId', userId)
            .query('SELECT id FROM Courses WHERE id = @courseId AND userId = @userId');
        if (!courseCheck.recordset.length) return { status: 404, jsonBody: { error: 'Course not found' } };
        const assessmentId = (0, uuid_1.v4)();
        const now = new Date();
        await db.request()
            .input('id', assessmentId)
            .input('courseId', courseId)
            .input('name', name.trim())
            .input('type', assessmentType)
            .input('weight', Number(weight))
            .input('now', now)
            .query(`INSERT INTO CourseAssessments (id, courseId, name, assessmentType, weight, dueDate, status, createdAt, updatedAt) VALUES (@id, @courseId, @name, @type, @weight, NULL, 'pending', @now, @now)`);
        return { status: 201, jsonBody: { success: true, data: { id: assessmentId, courseId, name: name.trim(), assessmentType, weight: Number(weight) } } };
    }
    catch (err) {
        ctx.error('addAssessment failed', err);
        return { status: 500, jsonBody: { success: false, error: 'Failed to add assessment' } };
    }
}
// ── Registrations ─────────────────────────────────────────────────────────────
functions_1.app.http('gradeCoursesList', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: listCoursesHandler,
    route: 'grades/courses',
});
functions_1.app.http('gradeCourseUploadOutline', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: uploadOutlineHandler,
    route: 'grades/courses/upload-outline',
});
functions_1.app.http('gradeCourseSingle', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getCourseHandler,
    route: 'grades/courses/{courseId}',
});
functions_1.app.http('gradeCourseRecordMark', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: recordMarkHandler,
    route: 'grades/courses/{courseId}/assessments/{assessmentId}/mark',
});
functions_1.app.http('gradeCourseAddAssessment', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: addAssessmentHandler,
    route: 'grades/courses/{courseId}/assessments',
});
functions_1.app.http('gradeCourseDelete', {
    methods: ['DELETE'],
    authLevel: 'anonymous',
    handler: deleteCourseHandler,
    route: 'grades/courses/{courseId}',
});
//# sourceMappingURL=index.js.map