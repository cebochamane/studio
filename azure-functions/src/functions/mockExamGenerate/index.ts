// AI Mock Exam Generation Endpoint
// POST /api/mock-exams/generate-ai — generate AI mock exam from course knowledge
// GET  /api/mock-exams/{id} — get a saved mock exam

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError, NotFoundError } from '@shared/errors';
import { CourseKnowledgeService } from '../../services/courseKnowledgeService';
import { MockExamAiService } from '../../services/mockExamAiService';

interface GenerateMockExamRequest {
  courseId: string;
  difficulty?: string;
  weakTopics?: string[];
}

async function generateMockExamHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'generateMockExam - started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method !== 'POST') {
      return { status: 405, jsonBody: { success: false, error: 'Method not allowed' } };
    }

    const body = (await request.json()) as GenerateMockExamRequest;

    if (!body.courseId) {
      throw new ValidationError('courseId is required');
    }

    // Ensure knowledge base is built
    const hasKB = await CourseKnowledgeService.hasKnowledgeBase(userId, body.courseId);
    if (!hasKB) {
      const buildResult = await CourseKnowledgeService.buildKnowledgeBase(userId, body.courseId);
      if (buildResult.chunksCreated === 0) {
        throw new ValidationError('No course content found. Upload notes or lectures first.');
      }
    }

    // Generate mock exam
    const exam = await MockExamAiService.generateForCourse(userId, body.courseId, {
      difficulty: body.difficulty,
      weakTopics: body.weakTopics,
    });

    Logger.info(context, `Generated mock exam ${exam.id} for course ${body.courseId}`);

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: exam,
      },
    };
  } catch (error) {
    Logger.error(context, 'generateMockExam failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

async function getMockExamHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'getMockExam - started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;
    const examId = request.params.id;

    if (!examId) {
      throw new ValidationError('Exam ID is required');
    }

    const exam = await MockExamAiService.getExam(userId, examId);
    if (!exam) {
      throw new NotFoundError('Mock exam not found');
    }

    return {
      status: 200,
      jsonBody: { success: true, data: exam },
    };
  } catch (error) {
    Logger.error(context, 'getMockExam failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('mockExamGenerateAi', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: generateMockExamHandler,
  route: 'mock-exams/generate-ai',
});

app.http('mockExamGet', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getMockExamHandler,
  route: 'mock-exams/{id}',
});
