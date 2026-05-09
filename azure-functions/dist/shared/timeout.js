"use strict";
/**
 * Timeout wrapper for async operations
 * Ensures no operation hangs indefinitely
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.withFileTimeout = exports.withSpeechTimeout = exports.withAITimeout = exports.withApiTimeout = exports.withDatabaseTimeout = exports.TIMEOUTS = exports.withTimeout = void 0;
const errors_1 = require("./errors");
/**
 * Execute async function with timeout
 * Throws TimeoutError if operation exceeds timeout
 */
async function withTimeout(fn, options) {
    const { timeoutMs, operationName = 'Operation' } = options;
    return Promise.race([
        fn(),
        new Promise((_, reject) => setTimeout(() => reject(new errors_1.TimeoutError(`${operationName} exceeded timeout of ${timeoutMs}ms`, { timeoutMs, operation: operationName })), timeoutMs))
    ]);
}
exports.withTimeout = withTimeout;
/**
 * Commonly used timeout configurations
 */
exports.TIMEOUTS = {
    // Database operations
    DATABASE_QUERY: 10000,
    DATABASE_WRITE: 15000,
    DATABASE_BULK: 30000,
    // External API calls
    API_CALL: 30000,
    OPENAI_CALL: 60000,
    SPEECH_CALL: 60000,
    ELEVENLABS_CALL: 30000,
    // File operations
    FILE_UPLOAD: 120000,
    FILE_DOWNLOAD: 60000,
    // Queue operations
    QUEUE_SEND: 10000,
    QUEUE_RECEIVE: 5000,
    // Blob storage
    BLOB_UPLOAD: 60000,
    BLOB_DOWNLOAD: 30000,
    BLOB_DELETE: 10000 // 10 seconds
};
/**
 * Execute database operation with timeout
 */
async function withDatabaseTimeout(fn, operationName = 'Database operation', isWrite = false) {
    const timeoutMs = isWrite ? exports.TIMEOUTS.DATABASE_WRITE : exports.TIMEOUTS.DATABASE_QUERY;
    return withTimeout(fn, { timeoutMs, operationName });
}
exports.withDatabaseTimeout = withDatabaseTimeout;
/**
 * Execute external API call with timeout
 */
async function withApiTimeout(fn, operationName = 'API call') {
    return withTimeout(fn, { timeoutMs: exports.TIMEOUTS.API_CALL, operationName });
}
exports.withApiTimeout = withApiTimeout;
/**
 * Execute AI call with timeout (longer timeout for LLMs)
 */
async function withAITimeout(fn, provider = 'AI provider') {
    return withTimeout(fn, { timeoutMs: exports.TIMEOUTS.OPENAI_CALL, operationName: `${provider} call` });
}
exports.withAITimeout = withAITimeout;
/**
 * Execute speech-to-text with timeout
 */
async function withSpeechTimeout(fn) {
    return withTimeout(fn, { timeoutMs: exports.TIMEOUTS.SPEECH_CALL, operationName: 'Speech-to-text' });
}
exports.withSpeechTimeout = withSpeechTimeout;
/**
 * Execute file operation with timeout
 */
async function withFileTimeout(fn, operation = 'upload') {
    const timeoutMs = operation === 'upload' ? exports.TIMEOUTS.FILE_UPLOAD : operation === 'download' ? exports.TIMEOUTS.FILE_DOWNLOAD : exports.TIMEOUTS.BLOB_DELETE;
    return withTimeout(fn, { timeoutMs, operationName: `File ${operation}` });
}
exports.withFileTimeout = withFileTimeout;
//# sourceMappingURL=timeout.js.map