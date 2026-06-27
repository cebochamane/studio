/**
 * POST /api/refresh
 * Exchange a valid refresh token for a new access + refresh token pair.
 * Implements refresh token rotation — the submitted token is revoked on use.
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { Logger, handleError, ValidationError, UnauthorizedError } from '@shared/errors';
import { refreshAccessToken } from '@shared/tokenManager';
import { rateLimitMiddleware } from '@shared/rateLimiter';

async function refreshHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'refresh - Request started');

  try {
    const clientIp = request.headers.get('x-forwarded-for') || 'unknown';
    try {
      rateLimitMiddleware(undefined, clientIp, '/api/refresh');
    } catch (rateLimitError) {
      const { statusCode, body } = handleError(rateLimitError);
      return { status: statusCode, jsonBody: body };
    }

    const body = (await request.json()) as { refreshToken?: string };
    if (!body?.refreshToken) {
      throw new ValidationError('Missing required field: refreshToken');
    }

    const deviceInfo = request.headers.get('user-agent') || undefined;
    let tokenPair: { accessToken: string; refreshToken: string; expiresIn: number };
    try {
      tokenPair = await refreshAccessToken(body.refreshToken, deviceInfo);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid refresh token';
      throw new UnauthorizedError(msg);
    }

    Logger.info(context, 'refresh - Token pair issued');

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          token: tokenPair.accessToken,
          refreshToken: tokenPair.refreshToken,
          expiresIn: tokenPair.expiresIn,
        },
      },
    };
  } catch (error) {
    Logger.error(context, 'refresh failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('refresh', {
  methods: ['POST'],
  authLevel: 'anonymous',
  route: 'refresh',
  handler: refreshHandler,
});
