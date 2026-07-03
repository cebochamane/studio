/**
 * JWT Authentication Middleware
 * Extracts and validates JWT tokens from Authorization header
 */

import { HttpRequest, InvocationContext } from '@azure/functions';
import * as jwt from 'jsonwebtoken';
import { UnauthorizedError } from './errors';
import { envConfig } from './env';
import { isTokenBlacklisted } from './tokenManager';

export interface AuthPayload {
  userId: string;
  email: string;
  iat: number;
  jti?: string;
}

/**
 * Extract JWT token from Authorization header
 * Expects: "Bearer <token>"
 */
export function extractToken(request: HttpRequest): string | null {
  const authHeader = request.headers.get('Authorization');
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer') {
    return null;
  }

  return parts[1];
}

/**
 * Verify JWT token and return decoded payload
 */
export function verifyToken(token: string): AuthPayload {
  try {
    const jwtSecret = envConfig.get('jwtSecret');
    if (!jwtSecret) {
      throw new UnauthorizedError('JWT secret not configured');
    }

    const decoded = jwt.verify(token, jwtSecret) as AuthPayload;
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError('Token has expired');
    }
    if (error instanceof jwt.JsonWebTokenError) {
      throw new UnauthorizedError('Invalid token');
    }
    throw new UnauthorizedError('Token verification failed');
  }
}

/**
 * Authenticate request and extract user info
 * Returns decoded auth payload or throws UnauthorizedError
 */
export function authenticateRequest(request: HttpRequest): AuthPayload {
  const token = extractToken(request);
  if (!token) {
    throw new UnauthorizedError('Missing or invalid Authorization header');
  }

  const payload = verifyToken(token);
  return payload;
}

/**
 * Check if user owns the resource (userId must match)
 */
export function authorizeResourceOwnership(userId: string, resourceOwnerId: string): void {
  if (userId !== resourceOwnerId) {
    throw new UnauthorizedError('Unauthorized: You do not have access to this resource');
  }
}

/**
 * Authenticate request and check the token's JTI against the blacklist.
 * Use this on sensitive endpoints (password change, account deletion, etc.)
 * where a logged-out token must be rejected immediately without waiting for
 * natural expiry.
 */
export async function authenticateRequestChecked(request: HttpRequest): Promise<AuthPayload> {
  const payload = authenticateRequest(request);
  if (payload.jti && await isTokenBlacklisted(payload.jti)) {
    throw new UnauthorizedError('Token has been revoked. Please log in again.');
  }
  return payload;
}

/**
 * Generate a signed delegation token for forwarding user identity
 * to the AI Engine. This replaces the insecure X-Forwarded-User pattern
 * with a cryptographically signed short-lived JWT.
 *
 * The AI Engine validates this token using the same JWT_SECRET.
 */
export function generateDelegationToken(userId: string, email: string): string {
  const jwtSecret = envConfig.get('jwtSecret');
  return jwt.sign(
    {
      sub: userId,
      userId,
      email,
      purpose: 'delegation',
      iss: 'uhambo-backend',
    },
    jwtSecret,
    { expiresIn: '5m' } // Short-lived: 5 minutes
  );
}
