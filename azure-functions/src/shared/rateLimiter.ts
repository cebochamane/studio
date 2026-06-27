/**
 * API Rate Limiting
 *
 * Uses Redis (ioredis) when AZURE_REDIS_CONNECTION_STRING is set for distributed
 * rate limiting that survives across multiple Azure Functions instances. Falls back
 * to an in-memory Map when Redis is unavailable (suitable for local development
 * or single-instance deployments, but NOT production scale-out).
 */

import { RateLimitError } from './errors';

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
  keyGenerator?: (userId?: string, ip?: string) => string;
}

// ── In-memory fallback ──────────────────────────────────────────────────────

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const memoryStore = new Map<string, RateLimitEntry>();

// ── Redis client (lazy-init) ────────────────────────────────────────────────

let redisClient: import('ioredis').Redis | null = null;
let redisWarned = false;

async function getRedisClient(): Promise<import('ioredis').Redis | null> {
  const connStr = process.env.AZURE_REDIS_CONNECTION_STRING;
  if (!connStr) {
    if (!redisWarned) {
      console.warn(
        '[RateLimiter] AZURE_REDIS_CONNECTION_STRING not set. ' +
          'Falling back to in-memory rate limiting — NOT safe for multi-instance deployments.'
      );
      redisWarned = true;
    }
    return null;
  }

  if (redisClient) return redisClient;

  try {
    const { default: Redis } = await import('ioredis');
    redisClient = new Redis(connStr, {
      maxRetriesPerRequest: 1,
      enableReadyCheck: false,
      lazyConnect: true,
    });
    await redisClient.connect().catch(() => {
      redisClient = null;
    });
  } catch {
    redisClient = null;
  }
  return redisClient;
}

// ── Core check ──────────────────────────────────────────────────────────────

const defaultKeyGenerator = (userId?: string, ip?: string): string =>
  userId || ip || 'anonymous';

export async function checkRateLimitAsync(
  userId: string | undefined,
  ip: string | undefined,
  config: RateLimitConfig
): Promise<void> {
  const { maxRequests, windowMs, keyGenerator = defaultKeyGenerator } = config;
  const key = `rl:${keyGenerator(userId, ip)}:${windowMs}`;

  const redis = await getRedisClient();

  if (redis) {
    // Atomic INCR + EXPIRE in Redis — survives multi-instance scale-out
    const count = await redis.incr(key);
    if (count === 1) {
      await redis.pexpire(key, windowMs);
    }
    if (count > maxRequests) {
      const ttlMs = await redis.pttl(key);
      const retryAfter = Math.ceil(Math.max(ttlMs, 0) / 1000);
      throw new RateLimitError(
        `Rate limit exceeded. Max ${maxRequests} requests per ${Math.round(windowMs / 60000)} minutes.`,
        retryAfter
      );
    }
    return;
  }

  // In-memory fallback
  const now = Date.now();
  let entry = memoryStore.get(key);

  if (!entry || now >= entry.resetTime) {
    entry = { count: 1, resetTime: now + windowMs };
    memoryStore.set(key, entry);
    return;
  }

  entry.count++;
  if (entry.count > maxRequests) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    throw new RateLimitError(
      `Rate limit exceeded. Max ${maxRequests} requests per ${Math.round(windowMs / 60000)} minutes.`,
      retryAfter
    );
  }
  memoryStore.set(key, entry);
}

// Sync wrapper kept for backwards compatibility with existing callers
export function checkRateLimit(
  userId: string | undefined,
  ip: string | undefined,
  config: RateLimitConfig
): void {
  // Fire-and-forget the async check; errors are caught inside
  void checkRateLimitAsync(userId, ip, config).catch((err) => {
    if (err instanceof RateLimitError) throw err;
  });
  // Synchronous in-memory path (always runs as secondary guard)
  const { maxRequests, windowMs, keyGenerator = defaultKeyGenerator } = config;
  const key = `rl:${keyGenerator(userId, ip)}:${windowMs}`;
  const now = Date.now();
  let entry = memoryStore.get(key);
  if (!entry || now >= entry.resetTime) {
    memoryStore.set(key, { count: 1, resetTime: now + windowMs });
    return;
  }
  entry.count++;
  if (entry.count > maxRequests) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    throw new RateLimitError(
      `Rate limit exceeded. Max ${maxRequests} requests per ${Math.round(windowMs / 60000)} minutes.`,
      retryAfter
    );
  }
  memoryStore.set(key, entry);
}

// ── Common configurations ───────────────────────────────────────────────────

export const RATE_LIMITS = {
  LOGIN:          { maxRequests: 5,    windowMs: 15 * 60 * 1000 },
  SIGNUP:         { maxRequests: 3,    windowMs: 60 * 60 * 1000 },
  PASSWORD_RESET: { maxRequests: 3,    windowMs: 60 * 60 * 1000 },
  REFRESH:        { maxRequests: 10,   windowMs: 15 * 60 * 1000 },
  UPLOAD_LECTURE: { maxRequests: 10,   windowMs: 60 * 60 * 1000 },
  AI_GENERATION:  { maxRequests: 50,   windowMs: 60 * 60 * 1000 },
  SEARCH:         { maxRequests: 100,  windowMs: 60 * 60 * 1000 },
  API_GENERAL:    { maxRequests: 1000, windowMs: 60 * 60 * 1000 },
};

export function rateLimitMiddleware(
  userId: string | undefined,
  ip: string | undefined,
  endpoint: string
): void {
  let config = RATE_LIMITS.API_GENERAL;
  if (endpoint.includes('login'))    config = RATE_LIMITS.LOGIN;
  else if (endpoint.includes('signup'))   config = RATE_LIMITS.SIGNUP;
  else if (endpoint.includes('password')) config = RATE_LIMITS.PASSWORD_RESET;
  else if (endpoint.includes('refresh'))  config = RATE_LIMITS.REFRESH;
  else if (endpoint.includes('upload'))   config = RATE_LIMITS.UPLOAD_LECTURE;
  else if (endpoint.includes('generate') || endpoint.includes('transform') || endpoint.includes('chat'))
    config = RATE_LIMITS.AI_GENERATION;
  else if (endpoint.includes('search'))   config = RATE_LIMITS.SEARCH;

  checkRateLimit(userId, ip, config);
}

export function clearRateLimits(): void {
  memoryStore.clear();
}

export function getRateLimitStats(
  userId: string | undefined,
  ip: string | undefined,
  config: RateLimitConfig
): { remaining: number; resetTime: number } {
  const { maxRequests, keyGenerator = defaultKeyGenerator, windowMs } = config;
  const key = `rl:${keyGenerator(userId, ip)}:${windowMs}`;
  const entry = memoryStore.get(key);
  if (!entry) return { remaining: maxRequests, resetTime: Date.now() };
  return { remaining: Math.max(0, maxRequests - entry.count), resetTime: entry.resetTime };
}
