import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '@shared/db';
import { authenticateRequest } from '@shared/auth';
import { CourseOutlineParser } from '../../services/courseOutlineParser';
import { GradeAiEngineClient } from '../../services/gradeAiEngineClient';
import { ClaudeOutlineParser } from '../../services/claudeOutlineParser';
import { GradeCalculationEngine } from '../../services/gradeCalculationEngine';

// ── List courses ──────────────────────────────────────────────────────────────

async function listCoursesHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const db = await getDatabase();
    const result = await db.request()
      .input('userId', userId)
      .query('SELECT * FROM Courses WHERE userId = @userId ORDER BY updatedAt DESC') as any;
    return { status: 200, jsonBody: { success: true, data: result.recordset } };
  } catch (err: any) {
    ctx.error('listCourses failed', err);
    return { status: 500, jsonBody: { success: false, error: 'Failed to load courses' } };
  }
}

// ── Upload & parse a course outline ──────────────────────────────────────────

async function uploadOutlineHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  let body: any;
  try { body = await req.json(); } catch { return { status: 400, jsonBody: { error: 'Invalid JSON body' } }; }
  if (!body?.content || !body?.moduleName) {
    return { status: 400, jsonBody: { error: 'content and moduleName are required' } };
  }

  const authorization = req.headers.get('Authorization') || req.headers.get('authorization') || undefined;

  let parsed: any;
  try {
  if (GradeAiEngineClient.isConfigured()) {
    const correlationId = req.headers.get('x-correlation-id') || uuidv4();
    const aiParsed: any = await GradeAiEngineClient.parseOutline(
      {
        module_name: body.moduleName,
        text: body.content,
        semester: body.semester,
        credits: body.credits ? Number(body.credits) : undefined,
        lecturer_name: body.lecturerName,
        target_grade: body.targetGrade ? Number(body.targetGrade) : undefined,
      },
      authorization,
      userId,
      correlationId,
    );
    parsed = {
      courseName: aiParsed.course?.module_name || body.moduleName,
      courseCode: body.courseCode,
      lecturer: aiParsed.course?.lecturer_name || body.lecturerName,
      semester: aiParsed.course?.semester || body.semester || 'Semester 1',
      year: new Date().getFullYear(),
      credits: aiParsed.course?.credits || (body.credits ? Number(body.credits) : null),
      targetGrade: body.targetGrade ? Number(body.targetGrade) : 50,
      assessments: (aiParsed.assessments || []).map((a: any) => ({
        name: a.name,
        type: a.assessment_type || 'other',
        weight: a.weighting,
        dueDate: a.due_date,
      })),
    };
  } else if (ClaudeOutlineParser.isConfigured()) {
    const claudeParsed = await ClaudeOutlineParser.parseOutline(body.content, {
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
  } else {
    parsed = CourseOutlineParser.parseText(body.content);
    parsed.courseName = parsed.courseName || body.moduleName;
    parsed.targetGrade = body.targetGrade ? Number(body.targetGrade) : 50;
    parsed.semester = parsed.semester || body.semester || 'Semester 1';
    parsed.lecturer = parsed.lecturer || body.lecturerName || null;
    parsed.credits = body.credits ? Number(body.credits) : null;
  }

  const validation = CourseOutlineParser.validate(parsed);
  if (!validation.valid) {
    return { status: 400, jsonBody: { error: 'Invalid course outline', details: validation.errors } };
  }

  const db = await getDatabase();
  const courseId = uuidv4();
  const outlineId = uuidv4();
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
      .input('id', uuidv4())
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
  } catch (err: any) {
    ctx.error('uploadOutline failed', err);
    return { status: 500, jsonBody: { success: false, error: err?.message || 'Failed to import course outline' } };
  }
}

// ── Get single course with grade breakdown ────────────────────────────────────

async function getCourseHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const courseId = req.params.courseId;
    const db = await getDatabase();

    const courseResult = await db.request()
      .input('courseId', courseId)
      .input('userId', userId)
      .query('SELECT * FROM Courses WHERE id = @courseId AND userId = @userId') as any;

    if (!courseResult.recordset.length) {
      return { status: 404, jsonBody: { error: 'Course not found' } };
    }

    const assessmentsResult = await db.request()
      .input('courseId', courseId)
      .query('SELECT * FROM CourseAssessments WHERE courseId = @courseId ORDER BY dueDate ASC') as any;

    const marksResult = await db.request()
      .input('courseId', courseId)
      .input('userId', userId)
      .query('SELECT * FROM AssessmentMarks WHERE courseId = @courseId AND userId = @userId') as any;

    const course = courseResult.recordset[0];
    const assessments = assessmentsResult.recordset;
    const marks = marksResult.recordset;

    const grades = GradeCalculationEngine.calculateCourseGrades(course, assessments, marks);

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: { course, assessments, grades },
      },
    };
  } catch (err: any) {
    ctx.error('getCourse failed', err);
    return { status: 500, jsonBody: { success: false, error: 'Failed to load course' } };
  }
}

// ── Record a mark ─────────────────────────────────────────────────────────────

async function recordMarkHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const { courseId, assessmentId } = req.params;
    const body = await req.json() as any;
    const { score, maxScore = 100 } = body;

    if (score == null) return { status: 400, jsonBody: { error: 'score is required' } };

    const db = await getDatabase();
    const percentage = (Number(score) / Number(maxScore)) * 100;
    const now = new Date();
    const markId = uuidv4();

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
  } catch (err: any) {
    ctx.error('recordMark failed', err);
    return { status: 500, jsonBody: { success: false, error: 'Failed to save mark' } };
  }
}

// ── Delete a course ───────────────────────────────────────────────────────────

async function deleteCourseHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const courseId = req.params.courseId;
    const db = await getDatabase();

    const check = await db.request()
      .input('courseId', courseId)
      .input('userId', userId)
      .query('SELECT id FROM Courses WHERE id = @courseId AND userId = @userId') as any;

    if (!check.recordset.length) {
      return { status: 404, jsonBody: { error: 'Course not found' } };
    }

    await db.request().input('courseId', courseId).query('DELETE FROM AssessmentMarks WHERE courseId = @courseId');
    await db.request().input('courseId', courseId).query('DELETE FROM CourseAssessments WHERE courseId = @courseId');
    await db.request().input('courseId', courseId).query('DELETE FROM CourseOutlines WHERE courseId = @courseId');
    await db.request().input('courseId', courseId).query('DELETE FROM Courses WHERE id = @courseId');

    return { status: 200, jsonBody: { success: true } };
  } catch (err: any) {
    ctx.error('deleteCourse failed', err);
    return { status: 500, jsonBody: { success: false, error: 'Failed to delete course' } };
  }
}

// ── Add a new assessment to an existing course ────────────────────────────────

async function addAssessmentHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const { courseId } = req.params;
    const body = await req.json() as any;
    const { name, assessmentType = 'assignment', weight } = body;

    if (!name?.trim()) return { status: 400, jsonBody: { error: 'name is required' } };
    if (weight == null || isNaN(Number(weight))) return { status: 400, jsonBody: { error: 'weight is required' } };

    const db = await getDatabase();
    const courseCheck = await db.request()
      .input('courseId', courseId)
      .input('userId', userId)
      .query('SELECT id FROM Courses WHERE id = @courseId AND userId = @userId') as any;

    if (!courseCheck.recordset.length) return { status: 404, jsonBody: { error: 'Course not found' } };

    const assessmentId = uuidv4();
    const now = new Date();

    await db.request()
      .input('id', assessmentId)
      .input('courseId', courseId)
      .input('name', name.trim())
      .input('type', assessmentType)
      .input('weight', Number(weight))
      .input('now', now)
      .query(`
        INSERT INTO CourseAssessments (id, courseId, name, assessmentType, weight, dueDate, status, createdAt, updatedAt)
        VALUES (@id, @courseId, @name, @type, @weight, NULL, 'pending', @now, @now)
      `);

    return { status: 201, jsonBody: { success: true, data: { id: assessmentId, courseId, name: name.trim(), assessmentType, weight: Number(weight) } } };
  } catch (err: any) {
    ctx.error('addAssessment failed', err);
    return { status: 500, jsonBody: { success: false, error: 'Failed to add assessment' } };
  }
}

// ── Registrations ─────────────────────────────────────────────────────────────

app.http('gradeCoursesList', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: listCoursesHandler,
  route: 'grades/courses',
});

app.http('gradeCourseUploadOutline', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: uploadOutlineHandler,
  route: 'grades/courses/upload-outline',
});

app.http('gradeCourseSingle', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getCourseHandler,
  route: 'grades/courses/{courseId}',
});

app.http('gradeCourseRecordMark', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: recordMarkHandler,
  route: 'grades/courses/{courseId}/assessments/{assessmentId}/mark',
});

app.http('gradeCourseAddAssessment', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: addAssessmentHandler,
  route: 'grades/courses/{courseId}/assessments',
});

app.http('gradeCourseDelete', {
  methods: ['DELETE'],
  authLevel: 'anonymous',
  handler: deleteCourseHandler,
  route: 'grades/courses/{courseId}',
});
