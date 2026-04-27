/**
 * Logout endpoint
 * Simply confirms logout (client handles token clearing)
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { Logger, handleError } from '@shared/errors';
import { authenticateRequest } from '@shared/auth';
import { initializeSentry, captureMessage, addBreadcrumb } from '@shared/monitoring';

/**
 * POST /api/logout
 * Clear session (client clears token from localStorage)
 */
async function logoutHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'logout - Request started');

  initializeSentry();

  try {
    // Verify user is authenticated
    const auth = authenticateRequest(request);
    const userId = auth.userId;

    addBreadcrumb(`User ${userId} logged out`, { userId }, 'auth');
    Logger.info(context, `User ${userId} logged out`);
    captureMessage(`User ${userId} logged out`, 'info');

    return {
      status: 200,
      jsonBody: {
        success: true,
        message: 'Logged out successfully. Please clear your token.'
      }
    };
  } catch (error) {
    Logger.error(context, 'logout failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('logout', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: logoutHandler,
  route: 'logout'
});
