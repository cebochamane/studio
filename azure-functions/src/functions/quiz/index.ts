// Quiz Generation & Management Endpoint
// POST /api/quiz/generate — generate AI quiz from course knowledge
// GET  /api/quiz — list quizzes (optional ?courseId= filter)
// GET  /api/quiz/{id} — get single quiz question
// POST /api/quiz/{id}/complete — mark quiz as completed

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError, NotFoundError } from '@shared/errors';
import { CourseKnowledgeService } from '../../services/courseKnowledgeService';
import { QuizAiService } from '../../services/quizAiService';

interface GenerateQuizRequest {
  courseId: string;
  questionCount?: number;
  difficulty?: string;
  weakTopics?: string[];
}

async function quizHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, `quiz - ${request.method}`);

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;
    const quizId = request.params.id;

    // ── POST /api/quiz/generate ──────────────────────────────────
    if (request.method === 'POST' && !quizId) {
      const body = (await request.json()) as GenerateQuizRequest;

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

      const result = await QuizAiService.generateForCourse(userId, body.courseId, {
        questionCount: body.questionCount,
        difficulty: body.difficulty,
        weakTopics: body.weakTopics,
      });

      Logger.info(context, `Generated ${result.questionsGenerated} quiz questions for course ${body.courseId}`);

      return {
        status: 200,
        jsonBody: {
          success: true,
          data: {
            questionsGenerated: result.questionsGenerated,
            quizzes: result.quizzes,
          },
        },
      };
    }

    // ── GET /api/quiz — list quizzes ─────────────────────────────
    if (request.method === 'GET' && !quizId) {
      const courseId = request.query.get('courseId') || undefined;
      const quizzes = await QuizAiService.listQuizzes(userId, courseId);

      return {
        status: 200,
        jsonBody: { success: true, data: quizzes },
      };
    }

    // ── GET /api/quiz/{id} — get single quiz ─────────────────────
    if (request.method === 'GET' && quizId) {
      const quiz = await QuizAiService.getQuiz(userId, quizId);
      if (!quiz) {
        throw new NotFoundError('Quiz not found');
      }

      return {
        status: 200,
        jsonBody: { success: true, data: quiz },
      };
    }

    // ── POST /api/quiz/{id}/complete — mark completed ────────────
    if (request.method === 'POST' && quizId) {
      await QuizAiService.completeQuiz(userId, quizId);

      // Award XP for quiz completion (fire-and-forget)
      awardXpForActivity(userId, 'quiz_complete', 25, context).catch(() => {});

      return {
        status: 200,
        jsonBody: { success: true, data: { message: 'Quiz marked as completed' } },
      };
    }

    return { status: 405, jsonBody: { success: false, error: 'Method not allowed' } };
  } catch (error) {
    Logger.error(context, 'quiz handler failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('quizGenerate', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: quizHandler,
  route: 'quiz/generate',
});

app.http('quizList', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: quizHandler,
  route: 'quiz',
});

app.http('quizGet', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: quizHandler,
  route: 'quiz/{id}',
});

app.http('quizComplete', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: quizHandler,
  route: 'quiz/{id}/complete',
});

/**
 * Award XP via the gamification endpoint (fire-and-forget helper).
 */
async function awardXpForActivity(
  userId: string,
  activity: string,
  amount: number,
  context: InvocationContext
): Promise<void> {
  try {
    const baseUrl = process.env.FUNCTIONS_WORKER_RUNTIME === 'node'
      ? 'http://localhost:7071'
      : process.env.FUNCTION_APP_URL || 'http://localhost:7071';

    await fetch(`${baseUrl}/api/gamification/xp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activity, amount }),
    });
  } catch {
    // XP award failure is non-critical
  }
}
