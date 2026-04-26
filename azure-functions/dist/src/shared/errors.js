"use strict";
/**
 * Error handling and logging utilities
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.handleError = exports.Logger = exports.ServiceError = exports.ConflictError = exports.UnauthorizedError = exports.NotFoundError = exports.ValidationError = exports.CustomError = void 0;
class CustomError extends Error {
    statusCode;
    message;
    details;
    constructor(statusCode, message, details) {
        super(message);
        this.statusCode = statusCode;
        this.message = message;
        this.details = details;
        this.name = 'CustomError';
    }
}
exports.CustomError = CustomError;
class ValidationError extends CustomError {
    constructor(message, details) {
        super(400, message, details);
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
class NotFoundError extends CustomError {
    constructor(message) {
        super(404, message);
        this.name = 'NotFoundError';
    }
}
exports.NotFoundError = NotFoundError;
class UnauthorizedError extends CustomError {
    constructor(message = 'Unauthorized') {
        super(401, message);
        this.name = 'UnauthorizedError';
    }
}
exports.UnauthorizedError = UnauthorizedError;
class ConflictError extends CustomError {
    constructor(message) {
        super(409, message);
        this.name = 'ConflictError';
    }
}
exports.ConflictError = ConflictError;
class ServiceError extends CustomError {
    constructor(message, details) {
        super(500, message, details);
        this.name = 'ServiceError';
    }
}
exports.ServiceError = ServiceError;
class Logger {
    static info(context, message, data) {
        context.log(`[INFO] ${message}`, data ? JSON.stringify(data) : '');
    }
    static warn(context, message, data) {
        context.warn(`[WARN] ${message}`, data ? JSON.stringify(data) : '');
    }
    static error(context, message, error) {
        context.error(`[ERROR] ${message}`, error ? JSON.stringify(error) : '');
    }
}
exports.Logger = Logger;
function handleError(error) {
    if (error instanceof CustomError) {
        const body = {
            success: false,
            error: error.message
        };
        if (error.details) {
            body.details = error.details;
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
                error: error.message
            }
        };
    }
    return {
        statusCode: 500,
        body: {
            success: false,
            error: 'Internal server error'
        }
    };
}
exports.handleError = handleError;
//# sourceMappingURL=errors.js.map