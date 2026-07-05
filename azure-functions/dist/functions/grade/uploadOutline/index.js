"use strict";
// Wave 2: Course Outline Upload API
// Handles file upload and parsing of course outlines
Object.defineProperty(exports, "__esModule", { value: true });
const db_1 = require("@shared/db");
const courseOutlineParser_1 = require("../../../services/courseOutlineParser");
const auth_1 = require("@shared/auth");
const gradeAiEngineClient_1 = require("../../../services/gradeAiEngineClient");
const env_1 = require("../../../shared/env");
const uuid_1 = require("uuid");
const uploadOutlineFunction = async (context, req) => {
    const method = req.method;
    let userId;
    try {
        userId = (0, auth_1.authenticateRequest)(req).userId;
    }
    catch {
        context.res = { status: 401, body: { error: 'Unauthorized' } };
        return;
    }
    try {
        if (!userId || method !== 'POST') {
            context.res = { status: 401, body: { error: 'Unauthorized' } };
            return;
        }
        // In a real implementation, you'd use formidable or busboy to parse multipart/form-data
        // For now, we'll expect text content in the body
        const body = req.body;
        if (!body || !body.content) {
            context.res = { status: 400, body: { error: 'Missing content or file' } };
            return;
        }
        const sourceType = body.sourceType || 'text_input';
        const fileName = body.fileName || 'outline.txt';
        // Parse via AI Engine compute service when configured.
        const authorization = (req.headers && (req.headers['authorization'] || req.headers['Authorization'])) || undefined;
        let parsed;
        if (gradeAiEngineClient_1.GradeAiEngineClient.isConfigured()) {
            const correlationId = (req.headers && (req.headers['x-correlation-id'] || req.headers['X-Correlation-ID'])) || (0, uuid_1.v4)();
            const aiParsed = await gradeAiEngineClient_1.GradeAiEngineClient.parseOutline({
                module_name: body.moduleName || 'Imported Course',
                text: body.content,
                semester: body.semester,
                credits: body.credits,
                lecturer_name: body.lecturerName,
                target_grade: body.targetGrade
            }, authorization, userId, correlationId);
            parsed = {
                courseName: aiParsed.course?.module_name || body.moduleName || 'Imported Course',
                courseCode: body.courseCode,
                lecturer: aiParsed.course?.lecturer_name,
                semester: aiParsed.course?.semester || 'Spring',
                year: new Date().getFullYear(),
                credits: aiParsed.course?.credits,
                targetGrade: body.targetGrade || 'B',
                assessments: (aiParsed.assessments || []).map((a) => ({
                    name: a.name,
                    type: a.assessment_type || 'other',
                    weight: a.weighting,
                    dueDate: a.due_date,
                    description: undefined
                }))
            };
        }
        else if (env_1.envConfig.isProduction()) {
            context.res = { status: 503, body: { error: 'Grade compute service unavailable' } };
            return;
        }
        else {
            parsed = courseOutlineParser_1.CourseOutlineParser.parseText(body.content);
        }
        // Validate
        const validation = courseOutlineParser_1.CourseOutlineParser.validate(parsed);
        if (!validation.valid) {
            context.res = {
                status: 400,
                body: {
                    error: 'Invalid course outline',
                    details: validation.errors
                }
            };
            return;
        }
        // Create the course
        const db = await (0, db_1.getDatabase)();
        const courseId = (0, uuid_1.v4)();
        const outlineId = (0, uuid_1.v4)();
        const now = new Date();
        // Insert course
        await db.request()
            .input('id', courseId)
            .input('userId', userId)
            .input('name', parsed.courseName)
            .input('code', parsed.courseCode || null)
            .input('lecturerName', parsed.lecturer || null)
            .input('semester', parsed.semester)
            .input('year', parsed.year)
            .input('credits', null)
            .input('targetGrade', parsed.targetGrade || 'B')
            .input('status', 'active')
            .input('notes', null)
            .input('createdAt', now)
            .input('updatedAt', now)
            .query(`
        INSERT INTO Courses 
        (id, userId, name, code, lecturerName, semester, year, credits, targetGrade, currentAverage, status, notes, createdAt, updatedAt)
        VALUES (@id, @userId, @name, @code, @lecturerName, @semester, @year, @credits, @targetGrade, 0, @status, @notes, @createdAt, @updatedAt)
      `);
        // Insert course outline record
        await db.request()
            .input('id', outlineId)
            .input('courseId', courseId)
            .input('sourceType', sourceType)
            .input('sourceFileName', fileName)
            .input('parsedJson', JSON.stringify(parsed))
            .input('parseStatus', 'parsed')
            .input('createdAt', now)
            .input('updatedAt', now)
            .query(`
        INSERT INTO CourseOutlines
        (id, courseId, sourceType, sourceFileName, parsedJson, parseStatus, createdAt, updatedAt)
        VALUES (@id, @courseId, @sourceType, @sourceFileName, @parsedJson, @parseStatus, @createdAt, @updatedAt)
      `);
        // Insert assessments
        for (const assessment of parsed.assessments) {
            const assessmentId = (0, uuid_1.v4)();
            await db.request()
                .input('id', assessmentId)
                .input('courseId', courseId)
                .input('name', assessment.name)
                .input('assessmentType', assessment.type)
                .input('weight', assessment.weight)
                .input('dueDate', assessment.dueDate ? new Date(assessment.dueDate) : null)
                .input('totalMarks', null)
                .input('description', assessment.description || null)
                .input('createdAt', now)
                .input('updatedAt', now)
                .query(`
          INSERT INTO CourseAssessments 
          (id, courseId, name, assessmentType, weight, dueDate, totalMarks, description, status, createdAt, updatedAt)
          VALUES (@id, @courseId, @name, @assessmentType, @weight, @dueDate, @totalMarks, @description, 'pending', @createdAt, @updatedAt)
        `);
        }
        context.res = {
            status: 201,
            body: {
                courseId,
                outlineId,
                parsed,
                message: 'Course outline uploaded and parsed successfully'
            }
        };
    }
    catch (error) {
        context.log.error('Course outline upload error:', error);
        context.res = { status: 500, body: { error: 'Internal server error' } };
    }
};
exports.default = uploadOutlineFunction;
//# sourceMappingURL=index.js.map