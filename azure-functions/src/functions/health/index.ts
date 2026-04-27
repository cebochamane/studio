import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { runAllHealthChecks } from '../../shared/health';
import { Logger } from '../../shared/errors';

/**
 * GET /api/health
 * Returns system health status and diagnostics
 */
export async function health(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  try {
    Logger.info(context, 'Health check requested');

    const healthStatus = await runAllHealthChecks(context);

    return {
      status: healthStatus.overall === 'healthy' ? 200 : 503,
      jsonBody: {
        success: true,
        data: healthStatus
      }
    };
  } catch (error) {
    Logger.error(context, 'Health check failed', error);

    return {
      status: 503,
      jsonBody: {
        success: false,
        error: 'Health check failed',
        message: error instanceof Error ? error.message : 'Unknown error'
      }
    };
  }
}

app.http('health', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: health
});
