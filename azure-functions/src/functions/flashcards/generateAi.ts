// AI Flashcard Generation Endpoint
// POST /api/flashcards/generate-ai — generate AI flashcards from course knowledge

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { CourseKnowledgeService } from '../../services/courseKnowledgeService';
import { FlashcardAiService } from '../../services/flashcardAiService';

interface GenerateAiRequest {
  courseId: string;
  cardCount?: number;
  regenerate?: boolean;
  weakTopics?: string[];
}

async function generateAiFlashcardsHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'generateAiFlashcards - started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    if (request.method !== 'POST') {
      return { status: 405, jsonBody: { success: false, error: 'Method not allowed' } };
    }

    const body = (await request.json()) as GenerateAiRequest;

    if (!body.courseId) {
      throw new ValidationError('courseId is required');
    }

    // Ensure knowledge base is built
    const hasKB = await CourseKnowledgeService.hasKnowledgeBase(userId, body.courseId);
    if (!hasKB) {
      Logger.info(context, 'Building knowledge base on-the-fly');
      const buildResult = await CourseKnowledgeService.buildKnowledgeBase(userId, body.courseId);
      if (buildResult.chunksCreated === 0) {
        throw new ValidationError('No course content found. Upload notes, lectures, or a course outline first.');
      }
    }

    // Generate flashcards
    const result = await FlashcardAiService.generateForCourse(userId, body.courseId, {
      cardCount: body.cardCount,
      regenerate: body.regenerate,
      weakTopics: body.weakTopics,
    });

    Logger.info(context, `Generated ${result.cardsGenerated} AI flashcards for course ${body.courseId}`);

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          cardsGenerated: result.cardsGenerated,
          cards: result.cards,
        },
      },
    };
  } catch (error) {
    Logger.error(context, 'generateAiFlashcards failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('flashcardsGenerateAi', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: generateAiFlashcardsHandler,
  route: 'flashcards/generate-ai',
});
