// Content Recommendations Endpoint
// GET /api/grades/courses/{courseId}/recommendations — AI content recommendations from GradeGuide

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError } from '@shared/errors';
import { ContentRecommender } from '../../../services/contentRecommender';

async function getRecommendationsHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'getRecommendations - started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;
    const courseId = request.params.courseId;

    if (!userId || !courseId) {
      return { status: 400, jsonBody: { error: 'Missing courseId' } };
    }

    const result = await ContentRecommender.getRecommendations(userId, courseId);

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: result,
      },
    };
  } catch (error) {
    Logger.error(context, 'getRecommendations failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('gradeRecommendations', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getRecommendationsHandler,
  route: 'grades/courses/{courseId}/recommendations',
});
