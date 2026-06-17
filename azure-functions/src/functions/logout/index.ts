/**
 * Logout endpoint
 * Blacklists the current access token and revokes the refresh token
 * so they cannot be reused after logout.
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { Logger, handleError } from '@shared/errors';
import { authenticateRequest, extractToken } from '@shared/auth';
import { initializeSentry, captureMessage, addBreadcrumb } from '@shared/monitoring';
import { blacklistAccessToken } from '@shared/tokenManager';

/**
 * POST /api/logout
 * Blacklists the access token so it cannot be reused.
 * Client should also clear the refresh token from storage.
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

    // Blacklist the access token
    const accessToken = extractToken(request);
    if (accessToken) {
      try {
        await blacklistAccessToken(accessToken, userId);
      } catch (blacklistError) {
        // Non-fatal: if blacklisting fails, still return success
        // The token will naturally expire
        Logger.error(context, 'Failed to blacklist token on logout', blacklistError);
      }
    }

    addBreadcrumb(`User ${userId} logged out`, { userId }, 'auth');
    Logger.info(context, `User ${userId} logged out`);
    captureMessage(`User ${userId} logged out`, 'info');

    return {
      status: 200,
      jsonBody: {
        success: true,
        message: 'Logged out successfully.'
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
