"use strict";
/**
 * Request and response logging middleware
 * Logs all incoming requests and outgoing responses with performance metrics
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.logAIOperation = exports.logFileOperation = exports.logAuthEvent = exports.logExternalCall = exports.logDatabaseOperation = exports.logResponse = exports.logRequest = void 0;
const errors_1 = require("./errors");
/**
 * Log incoming HTTP request
 */
function logRequest(context, request, userId) {
    const requestId = request.headers.get('x-request-id') || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const method = request.method;
    const url = request.url;
    const startTime = Date.now();
    errors_1.Logger.info(context, `[${method}] ${url}`, {
        requestId,
        method,
        path: url,
        userId,
        timestamp: new Date().toISOString()
    });
    return { requestId, method, url, startTime, userId };
}
exports.logRequest = logRequest;
/**
 * Log outgoing HTTP response with performance metrics
 */
function logResponse(context, logCtx, statusCode, responseSize) {
    const duration = Date.now() - logCtx.startTime;
    const durationMs = `${duration}ms`;
    errors_1.Logger.info(context, `[${logCtx.method}] ${logCtx.url} -> ${statusCode}`, {
        requestId: logCtx.requestId,
        statusCode,
        duration,
        durationMs,
        responseSize,
        userId: logCtx.userId,
        timestamp: new Date().toISOString()
    });
    // Warn if response is slow (>1 second)
    if (duration > 1000) {
        errors_1.Logger.warn(context, `Slow response: ${logCtx.method} ${logCtx.url} took ${durationMs}`, {
            requestId: logCtx.requestId,
            duration
        });
    }
}
exports.logResponse = logResponse;
/**
 * Log database operation
 */
function logDatabaseOperation(context, operation, table, duration, success = true) {
    const status = success ? 'success' : 'error';
    errors_1.Logger.info(context, `[DB] ${operation} on ${table} (${duration}ms)`, {
        operation,
        table,
        duration,
        status
    });
    if (duration > 500) {
        errors_1.Logger.warn(context, `Slow database operation: ${operation} on ${table} took ${duration}ms`);
    }
}
exports.logDatabaseOperation = logDatabaseOperation;
/**
 * Log external API call
 */
function logExternalCall(context, provider, endpoint, method, duration, statusCode, error) {
    const status = error ? 'error' : 'success';
    errors_1.Logger.info(context, `[${provider.toUpperCase()}] ${method} ${endpoint}`, {
        provider,
        endpoint,
        method,
        duration,
        statusCode,
        status,
        error
    });
    if (duration > 5000) {
        errors_1.Logger.warn(context, `Slow external API call: ${provider} ${endpoint} took ${duration}ms`);
    }
}
exports.logExternalCall = logExternalCall;
/**
 * Log authentication event
 */
function logAuthEvent(context, event, userId, success = true, error) {
    const status = success ? 'success' : 'failed';
    errors_1.Logger.info(context, `[AUTH] ${event} - ${status}`, {
        event,
        userId,
        status,
        error,
        timestamp: new Date().toISOString()
    });
}
exports.logAuthEvent = logAuthEvent;
/**
 * Log file operation
 */
function logFileOperation(context, operation, fileSize, duration, error) {
    const status = error ? 'failed' : 'success';
    errors_1.Logger.info(context, `[FILE] ${operation} - ${status}`, {
        operation,
        fileSize,
        duration,
        status,
        error
    });
}
exports.logFileOperation = logFileOperation;
/**
 * Log AI operation
 */
function logAIOperation(context, operation, provider, duration, tokens, error) {
    const status = error ? 'failed' : 'success';
    errors_1.Logger.info(context, `[AI] ${operation} (${provider}) - ${status}`, {
        operation,
        provider,
        duration,
        tokens,
        status,
        error
    });
}
exports.logAIOperation = logAIOperation;
//# sourceMappingURL=requestLogger.js.map