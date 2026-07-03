"use strict";
/**
 * API Rate Limiting
 *
 * Uses Redis (ioredis) when AZURE_REDIS_CONNECTION_STRING is set for distributed
 * rate limiting that survives across multiple Azure Functions instances. Falls back
 * to an in-memory Map when Redis is unavailable (suitable for local development
 * or single-instance deployments, but NOT production scale-out).
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRateLimitStats = exports.clearRateLimits = exports.rateLimitMiddleware = exports.RATE_LIMITS = exports.checkRateLimit = exports.checkRateLimitAsync = void 0;
const errors_1 = require("./errors");
const memoryStore = new Map();
// ── Redis client (lazy-init) ────────────────────────────────────────────────
let redisClient = null;
let redisWarned = false;
async function getRedisClient() {
    const connStr = process.env.AZURE_REDIS_CONNECTION_STRING;
    if (!connStr) {
        if (!redisWarned) {
            console.warn('[RateLimiter] AZURE_REDIS_CONNECTION_STRING not set. ' +
                'Falling back to in-memory rate limiting — NOT safe for multi-instance deployments.');
            redisWarned = true;
        }
        return null;
    }
    if (redisClient)
        return redisClient;
    try {
        const { default: Redis } = await Promise.resolve().then(() => __importStar(require('ioredis')));
        redisClient = new Redis(connStr, {
            maxRetriesPerRequest: 1,
            enableReadyCheck: false,
            lazyConnect: true,
        });
        await redisClient.connect().catch(() => {
            redisClient = null;
        });
    }
    catch {
        redisClient = null;
    }
    return redisClient;
}
// ── Core check ──────────────────────────────────────────────────────────────
const defaultKeyGenerator = (userId, ip) => userId || ip || 'anonymous';
async function checkRateLimitAsync(userId, ip, config) {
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
            throw new errors_1.RateLimitError(`Rate limit exceeded. Max ${maxRequests} requests per ${Math.round(windowMs / 60000)} minutes.`, retryAfter);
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
        throw new errors_1.RateLimitError(`Rate limit exceeded. Max ${maxRequests} requests per ${Math.round(windowMs / 60000)} minutes.`, retryAfter);
    }
    memoryStore.set(key, entry);
}
exports.checkRateLimitAsync = checkRateLimitAsync;
// Sync wrapper kept for backwards compatibility with existing callers
function checkRateLimit(userId, ip, config) {
    // Fire-and-forget the async check; errors are caught inside
    void checkRateLimitAsync(userId, ip, config).catch((err) => {
        if (err instanceof errors_1.RateLimitError)
            throw err;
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
        throw new errors_1.RateLimitError(`Rate limit exceeded. Max ${maxRequests} requests per ${Math.round(windowMs / 60000)} minutes.`, retryAfter);
    }
    memoryStore.set(key, entry);
}
exports.checkRateLimit = checkRateLimit;
// ── Common configurations ───────────────────────────────────────────────────
exports.RATE_LIMITS = {
    LOGIN: { maxRequests: 5, windowMs: 15 * 60 * 1000 },
    SIGNUP: { maxRequests: 3, windowMs: 60 * 60 * 1000 },
    PASSWORD_RESET: { maxRequests: 3, windowMs: 60 * 60 * 1000 },
    REFRESH: { maxRequests: 10, windowMs: 15 * 60 * 1000 },
    UPLOAD_LECTURE: { maxRequests: 10, windowMs: 60 * 60 * 1000 },
    AI_GENERATION: { maxRequests: 50, windowMs: 60 * 60 * 1000 },
    SEARCH: { maxRequests: 100, windowMs: 60 * 60 * 1000 },
    API_GENERAL: { maxRequests: 1000, windowMs: 60 * 60 * 1000 },
};
function rateLimitMiddleware(userId, ip, endpoint) {
    let config = exports.RATE_LIMITS.API_GENERAL;
    if (endpoint.includes('login'))
        config = exports.RATE_LIMITS.LOGIN;
    else if (endpoint.includes('signup'))
        config = exports.RATE_LIMITS.SIGNUP;
    else if (endpoint.includes('password'))
        config = exports.RATE_LIMITS.PASSWORD_RESET;
    else if (endpoint.includes('refresh'))
        config = exports.RATE_LIMITS.REFRESH;
    else if (endpoint.includes('upload'))
        config = exports.RATE_LIMITS.UPLOAD_LECTURE;
    else if (endpoint.includes('generate') || endpoint.includes('transform') || endpoint.includes('chat'))
        config = exports.RATE_LIMITS.AI_GENERATION;
    else if (endpoint.includes('search'))
        config = exports.RATE_LIMITS.SEARCH;
    checkRateLimit(userId, ip, config);
}
exports.rateLimitMiddleware = rateLimitMiddleware;
function clearRateLimits() {
    memoryStore.clear();
}
exports.clearRateLimits = clearRateLimits;
function getRateLimitStats(userId, ip, config) {
    const { maxRequests, keyGenerator = defaultKeyGenerator, windowMs } = config;
    const key = `rl:${keyGenerator(userId, ip)}:${windowMs}`;
    const entry = memoryStore.get(key);
    if (!entry)
        return { remaining: maxRequests, resetTime: Date.now() };
    return { remaining: Math.max(0, maxRequests - entry.count), resetTime: entry.resetTime };
}
exports.getRateLimitStats = getRateLimitStats;
//# sourceMappingURL=rateLimiter.js.map