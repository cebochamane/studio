import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { queryOneDb } from '@shared/db';
import { Logger, handleError } from '@shared/errors';

interface StatusResponse {
  success: boolean;
  data?: {
    enabled: boolean;
  };
  error?: string;
}

async function twoFAStatusHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, '2fa/status - Request started');

  try {
    const auth = authenticateRequest(request);
    const row = await queryOneDb<{ enabled: boolean }>(
      'SELECT enabled FROM TwoFASettings WHERE userId = @userId',
      { userId: auth.userId }
    );

    const response: StatusResponse = {
      success: true,
      data: {
        enabled: Boolean(row?.enabled)
      }
    };

    return { status: 200, jsonBody: response };
  } catch (error) {
    Logger.error(context, '2fa/status failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('twoFAStatus', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: '2fa/status',
  handler: twoFAStatusHandler
});
