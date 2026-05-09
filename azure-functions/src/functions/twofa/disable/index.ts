import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { authenticateRequest } from '@shared/auth';
import { executeDb } from '@shared/db';
import { Logger, handleError } from '@shared/errors';

async function twoFADisableHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, '2fa/disable - Request started');

  try {
    const auth = authenticateRequest(request);

    await executeDb(
      `UPDATE TwoFASettings
       SET enabled = 0,
           secret = NULL,
           backupCodes = NULL,
           lastVerified = NULL,
           updatedAt = GETUTCDATE()
       WHERE userId = @userId`,
      { userId: auth.userId }
    );

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: { disabled: true }
      }
    };
  } catch (error) {
    Logger.error(context, '2fa/disable failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('twoFADisable', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: '2fa/disable',
  handler: twoFADisableHandler
});
