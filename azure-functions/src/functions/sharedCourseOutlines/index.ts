/**
 * Shared Course Outlines — community library
 *
 * Required migration (run once in Azure SQL):
 *
 * CREATE TABLE SharedCourseOutlines (
 *   id            NVARCHAR(36)   NOT NULL PRIMARY KEY,
 *   contributorUserId NVARCHAR(36) NOT NULL,
 *   university    NVARCHAR(200)  NOT NULL,
 *   courseCode    NVARCHAR(50)   NOT NULL,
 *   courseName    NVARCHAR(200)  NOT NULL,
 *   semester      NVARCHAR(50)   NULL,
 *   year          INT            NULL,
 *   content       NVARCHAR(MAX)  NULL,
 *   parsedJson    NVARCHAR(MAX)  NULL,
 *   assessmentsCount INT         NOT NULL DEFAULT 0,
 *   usageCount    INT            NOT NULL DEFAULT 0,
 *   createdAt     DATETIME       NOT NULL,
 *   updatedAt     DATETIME       NOT NULL
 * );
 * CREATE INDEX IX_SharedCourseOutlines_University ON SharedCourseOutlines (university);
 * CREATE INDEX IX_SharedCourseOutlines_CourseCode  ON SharedCourseOutlines (courseCode);
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { getDatabase } from '../database';
import { authenticateRequest } from '../../shared/auth';
import { CourseOutlineParser } from '../../services/courseOutlineParser';

// ── Search ────────────────────────────────────────────────────────────────────

async function searchHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const university = req.query.get('university') || '';
    const courseCode = req.query.get('courseCode') || '';
    const q = req.query.get('q') || '';

    if (!university && !courseCode && !q) {
      return { status: 200, jsonBody: { success: true, data: [] } };
    }

    const db = await getDatabase();
    const request = db.request();
    const conditions: string[] = [];

    if (university) {
      conditions.push('LOWER(university) LIKE LOWER(@university)');
      request.input('university', `%${university}%`);
    }
    if (courseCode) {
      conditions.push('LOWER(courseCode) LIKE LOWER(@courseCode)');
      request.input('courseCode', `%${courseCode}%`);
    }
    if (q) {
      conditions.push('(LOWER(courseName) LIKE LOWER(@q) OR LOWER(courseCode) LIKE LOWER(@q2))');
      request.input('q', `%${q}%`);
      request.input('q2', `%${q}%`);
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const sql = `
      SELECT id, university, courseCode, courseName, semester, year,
             assessmentsCount, usageCount, createdAt
      FROM SharedCourseOutlines
      ${where}
      ORDER BY usageCount DESC, createdAt DESC
    `;

    const result = await (request as any).query(sql) as any;
    return { status: 200, jsonBody: { success: true, data: result.recordset } };
  } catch (err: any) {
    ctx.error('sharedOutlines search failed', err);
    // Table may not be provisioned yet — return empty instead of crashing
    return { status: 200, jsonBody: { success: true, data: [] } };
  }
}

// ── Contribute ────────────────────────────────────────────────────────────────

async function contributeHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const body = await req.json() as any;
    const { university, courseCode, courseName, semester, year, content, parsedJson } = body;

    if (!university || !courseCode || !courseName || !content) {
      return { status: 400, jsonBody: { error: 'university, courseCode, courseName and content are required' } };
    }

    let parsed: any;
    try {
      parsed = parsedJson
        ? (typeof parsedJson === 'string' ? JSON.parse(parsedJson) : parsedJson)
        : CourseOutlineParser.parseText(content);
    } catch {
      parsed = { assessments: [] };
    }
    const assessmentsCount = (parsed.assessments || []).length;

    const db = await getDatabase();
    const id = uuidv4();
    const now = new Date();

    await db.request()
      .input('id', id)
      .input('contributorUserId', userId)
      .input('university', university.trim())
      .input('courseCode', courseCode.trim().toUpperCase())
      .input('courseName', courseName.trim())
      .input('semester', semester || null)
      .input('year', year || now.getFullYear())
      .input('content', content)
      .input('parsedJson', JSON.stringify(parsed))
      .input('assessmentsCount', assessmentsCount)
      .input('now', now)
      .query(`
        INSERT INTO SharedCourseOutlines
          (id, contributorUserId, university, courseCode, courseName, semester, year,
           content, parsedJson, assessmentsCount, usageCount, createdAt, updatedAt)
        VALUES
          (@id, @contributorUserId, @university, @courseCode, @courseName, @semester, @year,
           @content, @parsedJson, @assessmentsCount, 0, @now, @now)
      `);

    return {
      status: 201,
      jsonBody: {
        success: true,
        data: { id, courseCode: courseCode.trim().toUpperCase(), courseName: courseName.trim() },
      },
    };
  } catch (err: any) {
    ctx.error('sharedOutlines contribute failed', err);
    return { status: 500, jsonBody: { success: false, error: 'Failed to save to community library' } };
  }
}

// ── Use (clone into user's courses) ──────────────────────────────────────────

async function useHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  let userId: string;
  try { userId = authenticateRequest(req as any).userId; }
  catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const sharedId = req.params.id;
    const db = await getDatabase();

    const sharedResult = await db.request()
      .input('id', sharedId)
      .query('SELECT * FROM SharedCourseOutlines WHERE id = @id') as any;

    if (!sharedResult.recordset.length) {
      return { status: 404, jsonBody: { error: 'Shared outline not found' } };
    }

    const shared = sharedResult.recordset[0];
    let parsed: any;
    try {
      parsed = typeof shared.parsedJson === 'string' ? JSON.parse(shared.parsedJson) : (shared.parsedJson || {});
    } catch {
      parsed = { assessments: [] };
    }

    const courseId = uuidv4();
    const outlineId = uuidv4();
    const now = new Date();

    await db.request()
      .input('id', courseId)
      .input('userId', userId)
      .input('name', shared.courseName)
      .input('code', shared.courseCode)
      .input('semester', shared.semester || 'Semester 1')
      .input('year', shared.year || now.getFullYear())
      .input('targetGrade', '50')
      .input('now', now)
      .query(`
        INSERT INTO Courses
          (id, userId, name, code, lecturerName, semester, year, credits, targetGrade,
           currentAverage, status, createdAt, updatedAt)
        VALUES
          (@id, @userId, @name, @code, NULL, @semester, @year, NULL, @targetGrade,
           0, 'active', @now, @now)
      `);

    // Store the outline for reference
    try {
      await db.request()
        .input('id', outlineId)
        .input('courseId', courseId)
        .input('parsedJson', shared.parsedJson || '{}')
        .input('now', now)
        .query(`
          INSERT INTO CourseOutlines (id, courseId, sourceType, sourceFileName, parsedJson, parseStatus, createdAt, updatedAt)
          VALUES (@id, @courseId, 'community', 'community-shared', @parsedJson, 'parsed', @now, @now)
        `);
    } catch { /* CourseOutlines may have different schema — non-fatal */ }

    for (const a of parsed.assessments || []) {
      await db.request()
        .input('id', uuidv4())
        .input('courseId', courseId)
        .input('name', a.name || 'Assessment')
        .input('type', a.type || 'other')
        .input('weight', a.weight || 0)
        .input('dueDate', a.dueDate ? new Date(a.dueDate) : null)
        .input('now', now)
        .query(`
          INSERT INTO CourseAssessments (id, courseId, name, assessmentType, weight, dueDate, status, createdAt, updatedAt)
          VALUES (@id, @courseId, @name, @type, @weight, @dueDate, 'pending', @now, @now)
        `);
    }

    // Bump usage count — non-fatal
    try {
      await db.request()
        .input('id', sharedId)
        .query('UPDATE SharedCourseOutlines SET usageCount = usageCount + 1, updatedAt = GETDATE() WHERE id = @id');
    } catch { /* ignore */ }

    return {
      status: 201,
      jsonBody: {
        success: true,
        data: {
          courseId,
          courseName: shared.courseName,
          assessmentsCreated: (parsed.assessments || []).length,
        },
      },
    };
  } catch (err: any) {
    ctx.error('sharedOutlines use failed', err);
    return { status: 500, jsonBody: { success: false, error: 'Failed to add course from library' } };
  }
}

// ── Autocomplete suggestions ──────────────────────────────────────────────────

async function suggestionsHandler(req: HttpRequest, ctx: InvocationContext): Promise<HttpResponseInit> {
  try { authenticateRequest(req as any); } catch { return { status: 401, jsonBody: { error: 'Unauthorized' } }; }

  try {
    const field = req.query.get('field') || 'university'; // 'university' | 'courseCode'
    const q = (req.query.get('q') || '').trim();
    const university = (req.query.get('university') || '').trim();

    if (!q) return { status: 200, jsonBody: { success: true, data: [] } };

    const db = await getDatabase();
    const request = db.request();
    request.input('q', `%${q}%`);

    let sql: string;
    if (field === 'courseCode') {
      if (university) {
        request.input('university', `%${university}%`);
        sql = `
          SELECT DISTINCT TOP 8 courseCode, courseName, university
          FROM SharedCourseOutlines
          WHERE (LOWER(courseCode) LIKE LOWER(@q) OR LOWER(courseName) LIKE LOWER(@q))
            AND LOWER(university) LIKE LOWER(@university)
          ORDER BY courseCode
        `;
      } else {
        sql = `
          SELECT DISTINCT TOP 8 courseCode, courseName, university
          FROM SharedCourseOutlines
          WHERE LOWER(courseCode) LIKE LOWER(@q) OR LOWER(courseName) LIKE LOWER(@q)
          ORDER BY courseCode
        `;
      }
    } else {
      sql = `
        SELECT DISTINCT TOP 8 university
        FROM SharedCourseOutlines
        WHERE LOWER(university) LIKE LOWER(@q)
        ORDER BY university
      `;
    }

    const result = await (request as any).query(sql) as any;
    return { status: 200, jsonBody: { success: true, data: result.recordset } };
  } catch (err: any) {
    ctx.error('sharedOutlines suggestions failed', err);
    return { status: 200, jsonBody: { success: true, data: [] } };
  }
}

// ── Registrations ─────────────────────────────────────────────────────────────

app.http('sharedOutlinesSuggestions', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: suggestionsHandler,
  route: 'grades/shared-outlines/suggestions',
});

app.http('sharedOutlinesSearch', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: searchHandler,
  route: 'grades/shared-outlines',
});

app.http('sharedOutlinesContribute', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: contributeHandler,
  route: 'grades/shared-outlines',
});

app.http('sharedOutlinesUse', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: useHandler,
  route: 'grades/shared-outlines/{id}/use',
});
