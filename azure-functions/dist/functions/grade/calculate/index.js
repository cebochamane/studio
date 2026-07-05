"use strict";
// Wave 2: Grade Calculations API Endpoint
// Get comprehensive grade metrics and forecasting for courses
Object.defineProperty(exports, "__esModule", { value: true });
const db_1 = require("@shared/db");
const gradeCalculationEngine_1 = require("../../../services/gradeCalculationEngine");
const auth_1 = require("@shared/auth");
const gradeAiEngineClient_1 = require("../../../services/gradeAiEngineClient");
const env_1 = require("../../../shared/env");
const uuid_1 = require("uuid");
const gradeCalculationFunction = async (context, req) => {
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
        const authorization = (req.headers && (req.headers['authorization'] || req.headers['Authorization'])) || undefined;
        // GET /api/courses/{courseId}/grades - Get comprehensive grade metrics
        if (method === 'GET' && courseId) {
            // Verify course ownership
            const course = await db.request()
                .input('courseId', courseId)
                .input('userId', userId)
                .query('SELECT * FROM Courses WHERE id = @courseId AND userId = @userId');
            if (!course.recordset.length) {
                context.res = { status: 404, body: { error: 'Course not found' } };
                return;
            }
            // Get assessments
            const assessments = await db.request()
                .input('courseId', courseId)
                .query('SELECT * FROM CourseAssessments WHERE courseId = @courseId');
            // Get marks
            const marks = await db.request()
                .input('courseId', courseId)
                .input('userId', userId)
                .query('SELECT * FROM AssessmentMarks WHERE courseId = @courseId AND userId = @userId');
            // Get risk flags
            const riskFlags = await db.request()
                .input('courseId', courseId)
                .input('userId', userId)
                .query('SELECT * FROM GradeRiskFlags WHERE courseId = @courseId AND userId = @userId AND resolved = 0');
            // Calculate grades using AI Engine compute service when configured;
            // otherwise fall back to local engine to preserve runtime compatibility.
            let gradeResult;
            if (gradeAiEngineClient_1.GradeAiEngineClient.isConfigured()) {
                const computePayload = gradeAiEngineClient_1.GradeAiEngineClient.toComputePayload(course.recordset[0], assessments.recordset, marks.recordset);
                const correlationId = (req.headers && (req.headers['x-correlation-id'] || req.headers['X-Correlation-ID'])) || (0, uuid_1.v4)();
                const forecast = await gradeAiEngineClient_1.GradeAiEngineClient.forecast(computePayload, authorization, userId, correlationId);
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
            else if (env_1.envConfig.isProduction()) {
                context.res = { status: 503, body: { error: 'Grade compute service unavailable' } };
                return;
            }
            else {
                gradeResult = gradeCalculationEngine_1.GradeCalculationEngine.calculateCourseGrades(course.recordset[0], assessments.recordset, marks.recordset);
            }
            // Get historical snapshots for chart
            const snapshots = await db.request()
                .input('courseId', courseId)
                .query(`
          SELECT snapshotDate, currentAverage, weightedAverage, projectedFinalGrade, passLikelihood
          FROM GradeSnapshots 
          WHERE courseId = @courseId 
          ORDER BY snapshotDate ASC
        `);
            context.res = {
                status: 200,
                body: {
                    course: course.recordset[0],
                    calculations: gradeResult,
                    riskFlags: riskFlags.recordset,
                    historicalData: snapshots.recordset,
                    summary: {
                        currentAverage: gradeResult.currentAverage,
                        weightedAverage: gradeResult.weightedAverage,
                        projectedFinalGrade: gradeResult.projectedFinalGrade,
                        remainingWeight: gradeResult.remainingWeight,
                        requiredScoreForTarget: gradeResult.requiredScoreForTarget,
                        passLikelihood: gradeResult.passLikelihood,
                        isOnTrack: gradeResult.isOnTrack
                    }
                }
            };
            return;
        }
        // GET /api/grades/semester - Get semester GPA and all course calculations
        if (method === 'GET' && !courseId) {
            const q = req.query;
            const semester = q?.semester || 'current';
            const year = q?.year || new Date().getFullYear();
            const educationLevel = q?.educationLevel || undefined;
            // Get all courses for semester/term
            let query = 'SELECT * FROM Courses WHERE userId = @userId';
            const request = db.request();
            if (educationLevel) {
                query += ' AND (educationLevel = @educationLevel OR educationLevel IS NULL)';
                request.input('educationLevel', educationLevel);
            }
            if (semester !== 'all') {
                // For high school, also match on term column
                if (educationLevel === 'high_school') {
                    query += ' AND (semester = @semester OR term = @semester) AND year = @year';
                }
                else {
                    query += ' AND semester = @semester AND year = @year';
                }
                request.input('semester', semester).input('year', year);
            }
            const courses = await request.input('userId', userId).query(query);
            if (!courses.recordset.length) {
                context.res = {
                    status: 200,
                    body: {
                        courses: [],
                        gpa: 0,
                        average: 0,
                        summary: {
                            totalCourses: 0,
                            completedCourses: 0,
                            at_risk: 0,
                            on_track: 0
                        }
                    }
                };
                return;
            }
            // Calculate grades for each course
            const courseGrades = [];
            let totalAverage = 0;
            let at_risk_count = 0;
            let on_track_count = 0;
            for (const course of courses.recordset) {
                const assessments = await db.request()
                    .input('courseId', course.id)
                    .query('SELECT * FROM CourseAssessments WHERE courseId = @courseId');
                const marks = await db.request()
                    .input('courseId', course.id)
                    .input('userId', userId)
                    .query('SELECT * FROM AssessmentMarks WHERE courseId = @courseId AND userId = @userId');
                let gradeResult;
                if (gradeAiEngineClient_1.GradeAiEngineClient.isConfigured()) {
                    const computePayload = gradeAiEngineClient_1.GradeAiEngineClient.toComputePayload(course, assessments.recordset, marks.recordset);
                    const correlationId = (req.headers && (req.headers['x-correlation-id'] || req.headers['X-Correlation-ID'])) || (0, uuid_1.v4)();
                    const forecast = await gradeAiEngineClient_1.GradeAiEngineClient.forecast(computePayload, authorization, userId, correlationId);
                    gradeResult = {
                        currentAverage: forecast.current_average,
                        weightedAverage: forecast.current_average,
                        projectedFinalGrade: forecast.projected_final,
                        remainingWeight: forecast.remaining_weight,
                        requiredScoreForTarget: forecast.required_average_for_target,
                        passLikelihood: (forecast.pass_probability || 0) * 100,
                        assessmentBreakdown: [],
                        isOnTrack: forecast.required_average_for_target !== null ? forecast.required_average_for_target <= 75 : true,
                        riskFactors: []
                    };
                }
                else if (env_1.envConfig.isProduction()) {
                    context.res = { status: 503, body: { error: 'Grade compute service unavailable' } };
                    return;
                }
                else {
                    gradeResult = gradeCalculationEngine_1.GradeCalculationEngine.calculateCourseGrades(course, assessments.recordset, marks.recordset);
                }
                courseGrades.push({
                    courseId: course.id,
                    courseName: course.name,
                    credits: course.credits,
                    targetGrade: course.targetGrade,
                    ...gradeResult
                });
                totalAverage += gradeResult.projectedFinalGrade;
                if (gradeResult.riskFactors.length > 0) {
                    at_risk_count++;
                }
                else {
                    on_track_count++;
                }
            }
            const semesterAverage = courses.recordset.length > 0 ? totalAverage / courses.recordset.length : 0;
            // GPA only applies to university students; high school uses simple average
            const gpa = educationLevel === 'high_school' ? null : gradeCalculationEngine_1.GradeCalculationEngine.calculateSemesterGPA(courseGrades.map(c => ({ ...c })), courseGrades.map(c => c.credits || 3));
            context.res = {
                status: 200,
                body: {
                    semester,
                    year,
                    educationLevel: educationLevel || 'university',
                    courses: courseGrades,
                    gpa,
                    semesterAverage,
                    summary: {
                        totalCourses: courses.recordset.length,
                        completedCourses: courses.recordset.filter(c => c.status === 'completed').length,
                        at_risk: at_risk_count,
                        on_track: on_track_count
                    }
                }
            };
            return;
        }
        context.res = { status: 405, body: { error: 'Method not allowed' } };
    }
    catch (error) {
        context.log.error('Grade calculation API error:', error);
        context.res = { status: 500, body: { error: 'Internal server error' } };
    }
};
exports.default = gradeCalculationFunction;
//# sourceMappingURL=index.js.map