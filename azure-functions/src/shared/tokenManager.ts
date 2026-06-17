/**
 * Token management utilities for JWT refresh and revocation.
 *
 * - Issues refresh tokens (stored hashed in DB) alongside access tokens.
 * - Supports token blacklisting on logout.
 * - Validates that refresh tokens are not revoked before issuing new access tokens.
 */

import * as crypto from 'crypto';
import * as jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { executeDb, queryOneDb } from './db';
import { envConfig } from './env';

const ACCESS_TOKEN_EXPIRY = '24h';
const REFRESH_TOKEN_EXPIRY_DAYS = 30;

/** Hash a token with SHA-256 for safe storage. */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/** Generate a cryptographically random refresh token. */
export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number; // seconds until access token expiry
}

/**
 * Issue a full token pair (access + refresh) for a user.
 * Stores the hashed refresh token in the database.
 */
export async function issueTokenPair(
  userId: string,
  email: string,
  deviceInfo?: string
): Promise<TokenPair> {
  const jwtSecret = envConfig.get('jwtSecret');
  const jti = uuidv4();

  // Access token with a JTI for blacklisting
  const accessToken = jwt.sign(
    { userId, email, jti },
    jwtSecret,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );

  // Refresh token
  const refreshToken = generateRefreshToken();
  const refreshTokenHash = hashToken(refreshToken);
  const expiresAt = new Date(
    Date.now() + REFRESH_TOKEN_EXPIRY_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();

  await executeDb(
    `INSERT INTO RefreshTokens (id, userId, tokenHash, expiresAt, isRevoked, deviceInfo, createdAt)
     VALUES (@id, @userId, @tokenHash, @expiresAt, 0, @deviceInfo, GETDATE())`,
    {
      id: uuidv4(),
      userId,
      tokenHash: refreshTokenHash,
      expiresAt,
      deviceInfo: deviceInfo || null,
    }
  );

  // Decode to get the expiry in seconds
  const decoded = jwt.decode(accessToken) as { exp: number } | null;
  const expiresIn = decoded?.exp
    ? decoded.exp - Math.floor(Date.now() / 1000)
    : 86400;

  return { accessToken, refreshToken, expiresIn };
}

/**
 * Validate a refresh token and issue a new token pair.
 * Revokes the old refresh token (rotation).
 */
export async function refreshAccessToken(
  refreshToken: string,
  deviceInfo?: string
): Promise<TokenPair> {
  const tokenHash = hashToken(refreshToken);

  const record = await queryOneDb<{
    id: string;
    userId: string;
    isRevoked: boolean;
    expiresAt: string;
  }>(
    `SELECT id, userId, isRevoked, expiresAt
     FROM RefreshTokens
     WHERE tokenHash = @tokenHash`,
    { tokenHash }
  );

  if (!record) {
    throw new Error('Invalid refresh token');
  }

  if (record.isRevoked) {
    // Token reuse detected — revoke ALL tokens for this user
    await revokeAllUserTokens(record.userId);
    throw new Error('Refresh token has been revoked. Please log in again.');
  }

  if (new Date(record.expiresAt) < new Date()) {
    throw new Error('Refresh token has expired. Please log in again.');
  }

  // Revoke the used refresh token (rotation)
  await executeDb(
    `UPDATE RefreshTokens SET isRevoked = 1, revokedAt = GETDATE() WHERE id = @id`,
    { id: record.id }
  );

  // Get user email for the new access token
  const user = await queryOneDb<{ email: string }>(
    'SELECT email FROM Users WHERE id = @userId',
    { userId: record.userId }
  );

  if (!user) {
    throw new Error('User not found');
  }

  // Issue new pair
  return issueTokenPair(record.userId, user.email, deviceInfo);
}

/**
 * Blacklist an access token (for logout).
 * The token's JTI is stored until its natural expiry for cleanup.
 */
export async function blacklistAccessToken(
  accessToken: string,
  userId: string
): Promise<void> {
  const jwtSecret = envConfig.get('jwtSecret');

  let decoded: { jti?: string; exp?: number };
  try {
    decoded = jwt.verify(accessToken, jwtSecret) as typeof decoded;
  } catch {
    // Token is already invalid/expired — nothing to blacklist
    return;
  }

  if (!decoded.jti) {
    return; // Token has no JTI, can't blacklist
  }

  const expiresAt = decoded.exp
    ? new Date(decoded.exp * 1000).toISOString()
    : new Date(Date.now() + 86400 * 1000).toISOString();

  await executeDb(
    `IF NOT EXISTS (SELECT 1 FROM TokenBlacklist WHERE jti = @jti)
     INSERT INTO TokenBlacklist (id, jti, userId, expiresAt, createdAt)
     VALUES (@id, @jti, @userId, @expiresAt, GETDATE())`,
    {
      id: uuidv4(),
      jti: decoded.jti,
      userId,
      expiresAt,
    }
  );
}

/**
 * Check if an access token's JTI has been blacklisted.
 */
export async function isTokenBlacklisted(jti: string): Promise<boolean> {
  const record = await queryOneDb<{ id: string }>(
    'SELECT id FROM TokenBlacklist WHERE jti = @jti',
    { jti }
  );
  return !!record;
}

/**
 * Revoke all refresh tokens for a user (e.g., on password change or token reuse).
 */
export async function revokeAllUserTokens(userId: string): Promise<void> {
  await executeDb(
    `UPDATE RefreshTokens SET isRevoked = 1, revokedAt = GETDATE()
     WHERE userId = @userId AND isRevoked = 0`,
    { userId }
  );
}

/**
 * Clean up expired refresh tokens and blacklist entries.
 * Should be called periodically (e.g., via a scheduled function).
 */
export async function cleanupExpiredTokens(): Promise<number> {
  let totalDeleted = 0;

  // Clean up expired refresh tokens
  const refreshResult = await executeDb(
    `DELETE FROM RefreshTokens WHERE expiresAt < GETDATE()`
  );
  totalDeleted += refreshResult?.rowsAffected?.[0] || 0;

  // Clean up expired blacklist entries
  const blacklistResult = await executeDb(
    `DELETE FROM TokenBlacklist WHERE expiresAt < GETDATE()`
  );
  totalDeleted += blacklistResult?.rowsAffected?.[0] || 0;

  return totalDeleted;
}
