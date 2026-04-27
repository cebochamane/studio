/**
 * API Rate Limiting
 * Prevents abuse by limiting requests per user/IP
 */

import { RateLimitError } from './errors';

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number; // Time window in milliseconds
  keyGenerator?: (userId?: string, ip?: string) => string;
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const store = new Map<string, RateLimitEntry>();

const defaultKeyGenerator = (userId?: string, ip?: string): string => {
  return userId || ip || 'anonymous';
};

/**
 * Check if request is within rate limit
 * Throws RateLimitError if limit exceeded
 */
export function checkRateLimit(
  userId: string | undefined,
  ip: string | undefined,
  config: RateLimitConfig
): void {
  const { maxRequests, windowMs, keyGenerator = defaultKeyGenerator } = config;
  const key = keyGenerator(userId, ip);
  const now = Date.now();

  // Get current entry
  let entry = store.get(key);

  // Reset if window expired
  if (!entry || now >= entry.resetTime) {
    entry = {
      count: 1,
      resetTime: now + windowMs
    };
    store.set(key, entry);
    return; // First request in window, allow
  }

  // Increment count
  entry.count++;

  // Check if limit exceeded
  if (entry.count > maxRequests) {
    const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
    throw new RateLimitError(
      `Rate limit exceeded. Max ${maxRequests} requests per ${Math.round(windowMs / 60000)} minutes.`,
      retryAfter
    );
  }

  // Update store
  store.set(key, entry);
}

/**
 * Common rate limit configurations
 */
export const RATE_LIMITS = {
  // Public endpoints
  LOGIN: { maxRequests: 5, windowMs: 15 * 60 * 1000 }, // 5 requests per 15 minutes
  SIGNUP: { maxRequests: 3, windowMs: 60 * 60 * 1000 }, // 3 requests per hour
  PASSWORD_RESET: { maxRequests: 3, windowMs: 60 * 60 * 1000 }, // 3 per hour

  // Authenticated endpoints
  UPLOAD_LECTURE: { maxRequests: 10, windowMs: 60 * 60 * 1000 }, // 10 uploads per hour
  AI_GENERATION: { maxRequests: 50, windowMs: 60 * 60 * 1000 }, // 50 AI calls per hour
  SEARCH: { maxRequests: 100, windowMs: 60 * 60 * 1000 }, // 100 searches per hour

  // General API
  API_GENERAL: { maxRequests: 1000, windowMs: 60 * 60 * 1000 } // 1000 requests per hour
};

/**
 * Middleware to check rate limits
 */
export function rateLimitMiddleware(
  userId: string | undefined,
  ip: string | undefined,
  endpoint: string
): void {
  // Get appropriate rate limit config for endpoint
  let config = RATE_LIMITS.API_GENERAL;

  if (endpoint.includes('login')) {
    config = RATE_LIMITS.LOGIN;
  } else if (endpoint.includes('signup')) {
    config = RATE_LIMITS.SIGNUP;
  } else if (endpoint.includes('password')) {
    config = RATE_LIMITS.PASSWORD_RESET;
  } else if (endpoint.includes('upload')) {
    config = RATE_LIMITS.UPLOAD_LECTURE;
  } else if (endpoint.includes('generate') || endpoint.includes('transform') || endpoint.includes('chat')) {
    config = RATE_LIMITS.AI_GENERATION;
  } else if (endpoint.includes('search')) {
    config = RATE_LIMITS.SEARCH;
  }

  checkRateLimit(userId, ip, config);
}

/**
 * Clear all rate limit entries (for testing)
 */
export function clearRateLimits(): void {
  store.clear();
}

/**
 * Get rate limit stats for a user
 */
export function getRateLimitStats(
  userId: string | undefined,
  ip: string | undefined,
  config: RateLimitConfig
): { remaining: number; resetTime: number } {
  const { maxRequests, keyGenerator = defaultKeyGenerator } = config;
  const key = keyGenerator(userId, ip);
  const entry = store.get(key);

  if (!entry) {
    return { remaining: maxRequests, resetTime: Date.now() };
  }

  const remaining = Math.max(0, maxRequests - entry.count);
  return { remaining, resetTime: entry.resetTime };
}
