"use strict";
/**
 * Production-grade error handling and logging utilities
 * Handles all error types, Sentry integration, and consistent error responses
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleError = exports.Logger = exports.TimeoutError = exports.ServiceError = exports.RateLimitError = exports.ConflictError = exports.ForbiddenError = exports.UnauthorizedError = exports.NotFoundError = exports.ValidationError = exports.CustomError = void 0;
// ==================== Error Classes ====================
class CustomError extends Error {
    statusCode;
    message;
    code;
    errorId;
    timestamp;
    context;
    constructor(statusCode, message, code = 'INTERNAL_ERROR', details, context) {
        super(message);
        this.statusCode = statusCode;
        this.message = message;
        this.code = code;
        this.name = 'CustomError';
        this.errorId = `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        this.timestamp = new Date();
        this.context = { ...context, details };
        Object.setPrototypeOf(this, CustomError.prototype);
    }
}
exports.CustomError = CustomError;
class ValidationError extends CustomError {
    constructor(message, details, context) {
        super(400, message, 'VALIDATION_ERROR', details, context);
        this.name = 'ValidationError';
        Object.setPrototypeOf(this, ValidationError.prototype);
    }
}
exports.ValidationError = ValidationError;
class NotFoundError extends CustomError {
    constructor(message, context) {
        super(404, message, 'NOT_FOUND', undefined, context);
        this.name = 'NotFoundError';
        Object.setPrototypeOf(this, NotFoundError.prototype);
    }
}
exports.NotFoundError = NotFoundError;
class UnauthorizedError extends CustomError {
    constructor(message = 'Unauthorized', context) {
        super(401, message, 'UNAUTHORIZED', undefined, context);
        this.name = 'UnauthorizedError';
        Object.setPrototypeOf(this, UnauthorizedError.prototype);
    }
}
exports.UnauthorizedError = UnauthorizedError;
class ForbiddenError extends CustomError {
    constructor(message = 'Forbidden', context) {
        super(403, message, 'FORBIDDEN', undefined, context);
        this.name = 'ForbiddenError';
        Object.setPrototypeOf(this, ForbiddenError.prototype);
    }
}
exports.ForbiddenError = ForbiddenError;
class ConflictError extends CustomError {
    constructor(message, context) {
        super(409, message, 'CONFLICT', undefined, context);
        this.name = 'ConflictError';
        Object.setPrototypeOf(this, ConflictError.prototype);
    }
}
exports.ConflictError = ConflictError;
class RateLimitError extends CustomError {
    constructor(message = 'Too many requests', retryAfter) {
        super(429, message, 'RATE_LIMIT_EXCEEDED', { retryAfter });
        this.name = 'RateLimitError';
        Object.setPrototypeOf(this, RateLimitError.prototype);
    }
}
exports.RateLimitError = RateLimitError;
class ServiceError extends CustomError {
    constructor(message, details, context) {
        super(500, message, 'SERVICE_ERROR', details, context);
        this.name = 'ServiceError';
        Object.setPrototypeOf(this, ServiceError.prototype);
    }
}
exports.ServiceError = ServiceError;
class TimeoutError extends CustomError {
    constructor(message = 'Request timeout', context) {
        super(504, message, 'TIMEOUT', undefined, context);
        this.name = 'TimeoutError';
        Object.setPrototypeOf(this, TimeoutError.prototype);
    }
}
exports.TimeoutError = TimeoutError;
// ==================== Logger ====================
class Logger {
    static isDev = process.env.NODE_ENV !== 'production';
    static info(context, message, data) {
        const logEntry = this.formatLog('INFO', message, data);
        context.log(logEntry);
    }
    static warn(context, message, data) {
        const logEntry = this.formatLog('WARN', message, data);
        context.warn(logEntry);
    }
    static error(context, message, error) {
        const errorInfo = this.formatError(error);
        const logEntry = this.formatLog('ERROR', message, errorInfo);
        context.error(logEntry);
    }
    static debug(context, message, data) {
        if (this.isDev) {
            const logEntry = this.formatLog('DEBUG', message, data);
            context.log(logEntry);
        }
    }
    static formatLog(level, message, data) {
        const timestamp = new Date().toISOString();
        const dataStr = data ? ` | ${JSON.stringify(data)}` : '';
        return `[${timestamp}] [${level}] ${message}${dataStr}`;
    }
    static formatError(error) {
        if (error instanceof CustomError) {
            return {
                errorId: error.errorId,
                name: error.name,
                message: error.message,
                code: error.code,
                statusCode: error.statusCode,
                context: error.context,
                stack: error.stack
            };
        }
        if (error instanceof Error) {
            return {
                name: error.name,
                message: error.message,
                stack: error.stack
            };
        }
        return { error: String(error) };
    }
}
exports.Logger = Logger;
// ==================== Error Handler ====================
function handleError(error, context) {
    if (error instanceof CustomError) {
        const body = {
            success: false,
            error: {
                message: error.message,
                code: error.code,
                errorId: error.errorId
            }
        };
        if (error.context?.details) {
            body.error.details = error.context.details;
        }
        // Include retry-after for rate limit errors
        if (error instanceof RateLimitError && error.context?.retryAfter) {
            body.retryAfter = error.context.retryAfter;
        }
        return {
            statusCode: error.statusCode,
            body
        };
    }
    if (error instanceof Error) {
        return {
            statusCode: 500,
            body: {
                success: false,
                error: {
                    message: 'Internal server error',
                    code: 'INTERNAL_ERROR'
                }
            }
        };
    }
    return {
        statusCode: 500,
        body: {
            success: false,
            error: {
                message: 'Internal server error',
                code: 'UNKNOWN_ERROR'
            }
        }
    };
}
exports.handleError = handleError;
//# sourceMappingURL=errors.js.map