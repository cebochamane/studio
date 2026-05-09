import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError } from '@shared/errors';
import { queryDb } from '@shared/db';

interface PodcastRecord {
  id: string;
  userId: string;
  lectureId?: string;
  title: string;
  script: string;
  audioUrl?: string;
  voiceName: string;
  estimatedDuration: number;
  createdAt: string;
}

async function podcastsListHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'podcastsList - GET');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    const podcasts = await queryDb<PodcastRecord>(
      `SELECT id, userId, lectureId, title, script, audioUrl, voiceName, estimatedDuration, createdAt
       FROM Podcasts
       WHERE userId = @userId
       ORDER BY createdAt DESC`,
      { userId }
    );

    return { status: 200, jsonBody: { success: true, data: podcasts } };
  } catch (error) {
    Logger.error(context, 'podcastsList failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('podcastsList', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: podcastsListHandler,
  route: 'podcasts'
});
