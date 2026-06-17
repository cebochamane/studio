/**
 * Auth endpoints - /api/auth/*
 *
 * NOTE: Login and signup are handled by the canonical endpoints:
 *   - POST /api/login  (functions/login/index.ts) - with rate limiting, 2FA, retry
 *   - POST /api/signup (functions/signup/index.ts) - with rate limiting, email verification
 *
 * This module only provides the /auth/me endpoint for token verification.
 * The old auth/login and auth/signup routes have been removed to eliminate
 * duplicate, less-secure authentication code paths.
 */

import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import * as jwt from 'jsonwebtoken';
import { queryOneDb } from '@shared/db';
import { Logger, handleError } from '@shared/errors';
import { envConfig } from '@shared/env';
import { initializeSentry } from '@shared/monitoring';

interface UserRow {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  isActive: boolean;
}

async function meHandler(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
  Logger.info(context, 'auth me - Request started');
  initializeSentry();

  try {
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return {
        status: 401,
        jsonBody: { success: false, error: 'Missing or invalid token' }
      };
    }

    const token = authHeader.substring(7);
    const jwtSecret = envConfig.get('jwtSecret');

    try {
      const decoded = jwt.verify(token, jwtSecret) as { userId: string };

      const user = await queryOneDb<UserRow>(
        'SELECT id, email, firstName, lastName, isActive FROM Users WHERE id = @userId',
        { userId: decoded.userId }
      );

      if (!user || !user.isActive) {
        return {
          status: 401,
          jsonBody: { success: false, error: 'User not found' }
        };
      }

      return {
        status: 200,
        jsonBody: {
          success: true,
          data: {
            user: {
              id: user.id,
              email: user.email,
              firstName: user.firstName,
              lastName: user.lastName
            }
          }
        }
      };
    } catch (jwtError) {
      return {
        status: 401,
        jsonBody: { success: false, error: 'Invalid token' }
      };
    }
  } catch (error) {
    Logger.error(context, 'auth me failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

// Only register the /auth/me endpoint.
// Login is at POST /api/login (functions/login/index.ts)
// Signup is at POST /api/signup (functions/signup/index.ts)
app.http('authMe', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: meHandler,
  route: 'auth/me'
});
