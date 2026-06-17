"use strict";
/**
 * API Rate Limiting
 * Prevents abuse by limiting requests per user/IP
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRateLimitStats = exports.clearRateLimits = exports.rateLimitMiddleware = exports.RATE_LIMITS = exports.checkRateLimit = void 0;
const errors_1 = require("./errors");
const store = new Map();
const defaultKeyGenerator = (userId, ip) => {
    return userId || ip || 'anonymous';
};
/**
 * Check if request is within rate limit
 * Throws RateLimitError if limit exceeded
 */
function checkRateLimit(userId, ip, config) {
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
        throw new errors_1.RateLimitError(`Rate limit exceeded. Max ${maxRequests} requests per ${Math.round(windowMs / 60000)} minutes.`, retryAfter);
    }
    // Update store
    store.set(key, entry);
}
exports.checkRateLimit = checkRateLimit;
/**
 * Common rate limit configurations
 */
exports.RATE_LIMITS = {
    // Public endpoints
    LOGIN: { maxRequests: 5, windowMs: 15 * 60 * 1000 },
    SIGNUP: { maxRequests: 3, windowMs: 60 * 60 * 1000 },
    PASSWORD_RESET: { maxRequests: 3, windowMs: 60 * 60 * 1000 },
    // Authenticated endpoints
    UPLOAD_LECTURE: { maxRequests: 10, windowMs: 60 * 60 * 1000 },
    AI_GENERATION: { maxRequests: 50, windowMs: 60 * 60 * 1000 },
    SEARCH: { maxRequests: 100, windowMs: 60 * 60 * 1000 },
    // General API
    API_GENERAL: { maxRequests: 1000, windowMs: 60 * 60 * 1000 } // 1000 requests per hour
};
/**
 * Middleware to check rate limits
 */
function rateLimitMiddleware(userId, ip, endpoint) {
    // Get appropriate rate limit config for endpoint
    let config = exports.RATE_LIMITS.API_GENERAL;
    if (endpoint.includes('login')) {
        config = exports.RATE_LIMITS.LOGIN;
    }
    else if (endpoint.includes('signup')) {
        config = exports.RATE_LIMITS.SIGNUP;
    }
    else if (endpoint.includes('password')) {
        config = exports.RATE_LIMITS.PASSWORD_RESET;
    }
    else if (endpoint.includes('upload')) {
        config = exports.RATE_LIMITS.UPLOAD_LECTURE;
    }
    else if (endpoint.includes('generate') || endpoint.includes('transform') || endpoint.includes('chat')) {
        config = exports.RATE_LIMITS.AI_GENERATION;
    }
    else if (endpoint.includes('search')) {
        config = exports.RATE_LIMITS.SEARCH;
    }
    checkRateLimit(userId, ip, config);
}
exports.rateLimitMiddleware = rateLimitMiddleware;
/**
 * Clear all rate limit entries (for testing)
 */
function clearRateLimits() {
    store.clear();
}
exports.clearRateLimits = clearRateLimits;
/**
 * Get rate limit stats for a user
 */
function getRateLimitStats(userId, ip, config) {
    const { maxRequests, keyGenerator = defaultKeyGenerator } = config;
    const key = keyGenerator(userId, ip);
    const entry = store.get(key);
    if (!entry) {
        return { remaining: maxRequests, resetTime: Date.now() };
    }
    const remaining = Math.max(0, maxRequests - entry.count);
    return { remaining, resetTime: entry.resetTime };
}
exports.getRateLimitStats = getRateLimitStats;
//# sourceMappingURL=rateLimiter.js.map