import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import * as jwt from 'jsonwebtoken';
import { executeDb } from '@shared/db';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { envConfig } from '@shared/env';

// POST /api/oauth/link/initiate
// Authenticated endpoint: returns a short-lived link token bound to current user

async function handler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  Logger.info(context, 'oauth link initiate - Request started');
  try {
    const auth = request.headers.get('authorization') || '';
    if (!auth.startsWith('Bearer ')) throw new ValidationError('Missing Authorization');
    const token = auth.replace('Bearer ', '').trim();
    const jwtSecret = envConfig.get('jwtSecret');
    if (!jwtSecret) throw new ValidationError('Server not configured');
    let payload: any;
    try { payload = jwt.verify(token, jwtSecret); } catch (err) { throw new ValidationError('Invalid token'); }
    const userId = payload.userId;
    if (!userId) throw new ValidationError('Invalid token payload');

    const linkToken = uuidv4();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString(); // 15 minutes
    await executeDb(`INSERT INTO LinkTokens (id, token, userId, expiresAt, createdAt) VALUES (@id, @token, @userId, @expiresAt, @createdAt)`, {
      id: uuidv4(),
      token: linkToken,
      userId,
      expiresAt,
      createdAt: now.toISOString()
    });

    return { status: 200, jsonBody: { success: true, linkToken } };
  } catch (error) {
    Logger.error(context, 'oauth link initiate failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('oauthLinkInitiate', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler,
  route: 'oauth/link/initiate'
});
