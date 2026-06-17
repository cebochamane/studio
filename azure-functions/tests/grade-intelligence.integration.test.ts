import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@azure/functions', () => ({
  app: { http: vi.fn() }
}));

const authMock = vi.fn();

const dbState = {
  courses: [] as any[],
  assessments: [] as any[],
  marks: [] as any[],
  outlines: [] as any[]
};

function makeRequestBuilder() {
  const params: Record<string, any> = {};

  return {
    input(name: string, value: any) {
      params[name] = value;
      return this;
    },
    async query(sql: string) {
      const normalized = sql.replace(/\s+/g, ' ').trim().toLowerCase();

      if (normalized.startsWith('insert into courses')) {
        dbState.courses.push({
          id: params.id,
          userId: params.userId,
          name: params.name,
          code: params.code,
          lecturerName: params.lecturerName,
          semester: params.semester,
          year: params.year,
          credits: params.credits,
          targetGrade: params.targetGrade,
          currentAverage: 0,
          status: params.status,
          notes: params.notes,
          createdAt: params.createdAt,
          updatedAt: params.updatedAt
        });
        return { recordset: [] };
      }

      if (normalized.includes('from courses where userid = @userid order by updatedat desc')) {
        return { recordset: dbState.courses.filter(course => course.userId === params.userId) };
      }

      if (normalized.includes('from courses where id = @courseid and userid = @userid')) {
        return { recordset: dbState.courses.filter(course => course.id === params.courseId && course.userId === params.userId) };
      }

      if (normalized.startsWith('update courses set currentaverage')) {
        const course = dbState.courses.find(item => item.id === params.courseId);
        if (course) {
          course.currentAverage = params.avgMarks;
        }
        return { recordset: [] };
      }

      if (normalized.startsWith('update courses set')) {
        const course = dbState.courses.find(item => item.id === params.courseId && item.userId === params.userId);
        if (course) {
          if (params.name !== undefined) course.name = params.name;
          if (params.lecturerName !== undefined) course.lecturerName = params.lecturerName;
          if (params.targetGrade !== undefined) course.targetGrade = params.targetGrade;
          if (params.status !== undefined) course.status = params.status;
          if (params.notes !== undefined) course.notes = params.notes;
          course.updatedAt = params.updatedAt;
        }
        return { recordset: [] };
      }

      if (normalized.startsWith('delete from courses')) {
        dbState.courses = dbState.courses.filter(course => course.id !== params.courseId);
        return { recordset: [] };
      }

      if (normalized.startsWith('insert into courseassessments')) {
        dbState.assessments.push({
          id: params.id,
          courseId: params.courseId,
          name: params.name,
          assessmentType: params.assessmentType,
          weight: params.weight,
          dueDate: params.dueDate,
          totalMarks: params.totalMarks,
          description: params.description,
          status: 'pending',
          createdAt: params.createdAt,
          updatedAt: params.updatedAt
        });
        return { recordset: [] };
      }

      if (normalized.includes('from courseassessments where courseid = @courseid order by duedate asc')) {
        return { recordset: dbState.assessments.filter(assessment => assessment.courseId === params.courseId) };
      }

      if (normalized.includes('from courseassessments where id = @assessmentid and courseid = @courseid')) {
        return { recordset: dbState.assessments.filter(assessment => assessment.id === params.assessmentId && assessment.courseId === params.courseId) };
      }

      if (normalized.startsWith('insert into assessmentmarks')) {
        dbState.marks.push({
          id: params.id,
          assessmentId: params.assessmentId,
          courseId: params.courseId,
          userId: params.userId,
          marksObtained: params.marksObtained,
          marksPercentage: params.marksPercentage,
          feedback: params.feedback,
          submittedAt: params.submittedAt,
          recordedAt: params.recordedAt,
          updatedAt: params.updatedAt
        });
        return { recordset: [] };
      }

      if (normalized.includes('from assessmentmarks where assessmentid = @assessmentid and userid = @userid')) {
        return { recordset: dbState.marks.filter(mark => mark.assessmentId === params.assessmentId && mark.userId === params.userId) };
      }

      if (normalized.includes('from assessmentmarks where courseid = @courseid and userid = @userid')) {
        return { recordset: dbState.marks.filter(mark => mark.courseId === params.courseId && mark.userId === params.userId) };
      }

      if (normalized.includes('avg(markspercentage) as avgmarks')) {
        const rows = dbState.marks.filter(mark => mark.courseId === params.courseId && mark.userId === params.userId && mark.marksPercentage !== null && mark.marksPercentage !== undefined);
        const avgMarks = rows.length ? rows.reduce((sum, mark) => sum + Number(mark.marksPercentage || 0), 0) / rows.length : 0;
        return { recordset: [{ avgMarks }] };
      }

      if (normalized.startsWith('insert into courseoutlines')) {
        dbState.outlines.push({
          id: params.id,
          courseId: params.courseId,
          sourceType: params.sourceType,
          sourceFileName: params.sourceFileName,
          parsedJson: params.parsedJson,
          parseStatus: params.parseStatus,
          createdAt: params.createdAt,
          updatedAt: params.updatedAt
        });
        return { recordset: [] };
      }

      if (normalized.startsWith('select * from grad_riskflags')) {
        return { recordset: [] };
      }

      if (normalized.includes('from gradriskflags')) {
        return { recordset: [] };
      }

      if (normalized.startsWith('select snapshotdate')) {
        return { recordset: [] };
      }

      if (normalized.startsWith('select totalmarks from courseassessments')) {
        const assessment = dbState.assessments.find(item => item.id === params.assessmentId);
        return { recordset: [{ totalMarks: assessment?.totalMarks ?? 100 }] };
      }

      if (normalized.startsWith('select id from assessmentmarks where assessmentid = @assessmentid and userid = @userid')) {
        return { recordset: dbState.marks.filter(mark => mark.assessmentId === params.assessmentId && mark.userId === params.userId) };
      }

      return { recordset: [] };
    }
  };
}

vi.mock('../src/functions/database', () => ({
  getDatabase: vi.fn(async () => ({ request: makeRequestBuilder }))
}));

vi.mock('@shared/auth', () => ({
  authenticateRequest: authMock
}));

const forecastMock = vi.fn();
const parseOutlineMock = vi.fn();
const isConfiguredMock = vi.fn();

vi.mock('../src/services/gradeAiEngineClient', () => ({
  GradeAiEngineClient: {
    isConfigured: isConfiguredMock,
    forecast: forecastMock,
    parseOutline: parseOutlineMock,
    toComputePayload: vi.fn((course: any, assessments: any[], marks: any[]) => ({ course, assessments, marks }))
  }
}));

const calculateCourseGradesMock = vi.fn();
const calculateSemesterGPAMock = vi.fn();

vi.mock('../src/services/gradeCalculationEngine', () => ({
  GradeCalculationEngine: {
    calculateCourseGrades: calculateCourseGradesMock,
    calculateSemesterGPA: calculateSemesterGPAMock
  }
}));

const parseTextMock = vi.fn();
const validateMock = vi.fn();

vi.mock('../src/services/courseOutlineParser', () => ({
  CourseOutlineParser: {
    parseText: parseTextMock,
    validate: validateMock
  }
}));

vi.mock('../src/shared/env', () => ({
  envConfig: {
    isProduction: vi.fn(),
    getOptional: vi.fn()
  }
}));

vi.mock('uuid', () => ({
  v4: vi.fn()
}));

const { envConfig } = await import('../src/shared/env');
const { v4: uuidv4 } = await import('uuid');

function makeContext(path: string) {
  return {
    bindingData: { path },
    log: { error: vi.fn(), info: vi.fn(), warn: vi.fn() }
  } as any;
}

function makeRequest(method: string, body?: any, headers: Record<string, string> = {}) {
  return {
    method,
    body,
    headers: {
      get(name: string) {
        return headers[name] || headers[name.toLowerCase()] || null;
      },
      ...headers
    },
    query: new URLSearchParams()
  } as any;
}

describe('Grade Intelligence integration verification', () => {
  beforeEach(() => {
    dbState.courses = [];
    dbState.assessments = [];
    dbState.marks = [];
    dbState.outlines = [];
    vi.clearAllMocks();
    (uuidv4 as any).mockImplementation(() => 'uuid-1');
    authMock.mockImplementation((request: any) => {
      const token = request.headers?.get?.('Authorization') || request.headers?.get?.('authorization');
      if (token === 'Bearer user-1-token') return { userId: 'user-1' };
      if (token === 'Bearer user-2-token') return { userId: 'user-2' };
      throw new Error('Unauthorized');
    });
    (envConfig.isProduction as any).mockReturnValue(false);
    isConfiguredMock.mockReturnValue(true);
    forecastMock.mockResolvedValue({
      current_average: 82,
      projected_final: 88,
      remaining_weight: 25,
      required_average_for_target: 74,
      pass_probability: 0.91
    });
    parseOutlineMock.mockResolvedValue({
      course: { module_name: 'Software Engineering', lecturer_name: 'Prof. Ada', semester: 'Spring', credits: 3 },
      assessments: [
        { name: 'Midterm', assessment_type: 'exam', weighting: 40, due_date: '2026-06-01' },
        { name: 'Project', assessment_type: 'assignment', weighting: 60, due_date: '2026-07-01' }
      ]
    });
    parseTextMock.mockReturnValue({
      courseName: 'Software Engineering',
      courseCode: 'SE101',
      lecturer: 'Prof. Ada',
      semester: 'Spring',
      year: 2026,
      credits: 3,
      targetGrade: 'B',
      assessments: [
        { name: 'Midterm', type: 'exam', weight: 40, dueDate: '2026-06-01' },
        { name: 'Project', type: 'assignment', weight: 60, dueDate: '2026-07-01' }
      ]
    });
    validateMock.mockReturnValue({ valid: true, errors: [] });
    calculateCourseGradesMock.mockReturnValue({
      currentAverage: 72,
      weightedAverage: 72,
      projectedFinalGrade: 75,
      remainingWeight: 25,
      requiredScoreForTarget: 80,
      passLikelihood: 0.6,
      assessmentBreakdown: [],
      isOnTrack: true,
      riskFactors: []
    });
    calculateSemesterGPAMock.mockReturnValue(3.1);
  });

  it('verifies auth, persistence, compute, parsing, service auth, observability, and fallback', async () => {
    const { default: courseHandler } = await import('../src/functions/grade/course/index');
    const { default: assessmentHandler } = await import('../src/functions/grade/assessment/index');
    const { default: markHandler } = await import('../src/functions/grade/mark/index');
    const { default: calculateHandler } = await import('../src/functions/grade/calculate/index');
    const { default: uploadOutlineHandler } = await import('../src/functions/grade/uploadOutline/index');

    const createCourseContext = makeContext('api/courses');
    await courseHandler(
      createCourseContext,
      makeRequest('POST', {
        name: 'Software Engineering',
        semester: 'Spring',
        targetGrade: 'B',
        userId: 'spoofed-user'
      }, { Authorization: 'Bearer user-1-token', 'x-correlation-id': 'corr-1' })
    );

    const createdCourse = dbState.courses[0];
    expect(createdCourse.userId).toBe('user-1');
    expect(createCourseContext.res.status).toBe(201);

    const listContext = makeContext('api/courses');
    await courseHandler(listContext, makeRequest('GET', undefined, { Authorization: 'Bearer user-1-token' }));
    expect(listContext.res.status).toBe(200);
    expect(listContext.res.body).toHaveLength(1);

    const otherUserContext = makeContext(`api/courses/${createdCourse.id}`);
    await courseHandler(otherUserContext, makeRequest('GET', undefined, { Authorization: 'Bearer user-2-token' }));
    expect(otherUserContext.res.status).toBe(404);

    const assessmentContext = makeContext(`api/courses/${createdCourse.id}/assessments`);
    await assessmentHandler(
      assessmentContext,
      makeRequest('POST', {
        name: 'Midterm',
        assessmentType: 'exam',
        weight: 40,
        totalMarks: 100,
        userId: 'spoofed-user'
      }, { Authorization: 'Bearer user-1-token' })
    );
    expect(assessmentContext.res.status).toBe(201);
    expect(dbState.assessments[0].courseId).toBe(createdCourse.id);

    const badAssessmentContext = makeContext('api/courses/bad-course/assessments');
    await assessmentHandler(badAssessmentContext, makeRequest('POST', { name: 'Bad', assessmentType: 'exam', weight: 10 }, { Authorization: 'Bearer user-1-token' }));
    expect(badAssessmentContext.res.status).toBe(404);

    const markContext = makeContext(`api/courses/${createdCourse.id}/assessments/${dbState.assessments[0].id}/marks`);
    await markHandler(markContext, makeRequest('POST', { marksObtained: 82, feedback: 'good' }, { Authorization: 'Bearer user-1-token' }));
    expect(markContext.res.status).toBe(201);
    expect(dbState.marks[0].assessmentId).toBe(dbState.assessments[0].id);

    const unauthorizedMarkContext = makeContext(`api/courses/${createdCourse.id}/assessments/${dbState.assessments[0].id}/marks`);
    await markHandler(unauthorizedMarkContext, makeRequest('POST', { marksObtained: 90 }, { Authorization: 'Bearer user-2-token' }));
    expect(unauthorizedMarkContext.res.status).toBe(404);

    const calculateContext = makeContext(`api/courses/${createdCourse.id}/grades`);
    await calculateHandler(calculateContext, makeRequest('GET', undefined, { Authorization: 'Bearer user-1-token', 'x-correlation-id': 'corr-calc' }));
    expect(calculateContext.res.status).toBe(200);
    expect(calculateContext.res.body.calculations.currentAverage).toBe(82);
    expect(calculateContext.res.body.calculations.projectedFinalGrade).toBe(88);
    expect(calculateContext.res.body.calculations.requiredScoreForTarget).toBe(74);
    expect(calculateContext.res.body.calculations.passLikelihood).toBe(91);

    expect(forecastMock).toHaveBeenCalled();
    const [payload, authorization, forwardedUser, correlationId] = forecastMock.mock.calls[0];
    expect(authorization).toBe('Bearer user-1-token');
    expect(forwardedUser).toBe('user-1');
    expect(correlationId).toBe('corr-calc');
    expect(payload.course.id).toBe(createdCourse.id);

    const outlineContext = makeContext('api/grades/parse-outline');
    await uploadOutlineHandler(
      outlineContext,
      makeRequest('POST', {
        content: 'outline text',
        moduleName: 'Software Engineering',
        semester: 'Spring',
        credits: 3,
        lecturerName: 'Prof. Ada',
        targetGrade: 'B'
      }, { Authorization: 'Bearer user-1-token', 'x-correlation-id': 'corr-outline' })
    );
    expect(outlineContext.res.status).toBe(201);
    expect(outlineContext.res.body.parsed.assessments).toHaveLength(2);
    expect(dbState.outlines).toHaveLength(1);

    (envConfig.isProduction as any).mockReturnValue(true);
    isConfiguredMock.mockReturnValue(false);
    const prodFallbackContext = makeContext(`api/courses/${createdCourse.id}/grades`);
    await calculateHandler(prodFallbackContext, makeRequest('GET', undefined, { Authorization: 'Bearer user-1-token' }));
    expect(prodFallbackContext.res.status).toBe(503);

    (envConfig.isProduction as any).mockReturnValue(false);
    isConfiguredMock.mockReturnValue(false);
    const devFallbackContext = makeContext(`api/courses/${createdCourse.id}/grades`);
    await calculateHandler(devFallbackContext, makeRequest('GET', undefined, { Authorization: 'Bearer user-1-token' }));
    expect(devFallbackContext.res.status).toBe(200);
    expect(devFallbackContext.res.body.calculations.currentAverage).toBe(72);
  });
});