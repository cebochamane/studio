"use strict";
/**
 * Centralized error response handling
 * Ensures consistent error responses across all endpoints
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.serviceError = exports.notFoundError = exports.forbiddenError = exports.unauthorizedError = exports.validationError = exports.handleEndpoint = exports.createErrorResponse = exports.ApiError = void 0;
const monitoring_1 = require("./monitoring");
const errors_1 = require("./errors");
class ApiError extends Error {
    statusCode;
    errorCode;
    details;
    constructor(statusCode, message, errorCode, details) {
        super(message);
        this.statusCode = statusCode;
        this.errorCode = errorCode;
        this.details = details;
        this.name = 'ApiError';
    }
}
exports.ApiError = ApiError;
/**
 * Create standardized error response
 */
function createErrorResponse(error, context, userId) {
    let statusCode = 500;
    let errorMessage = 'Internal server error';
    let errorCode = 'INTERNAL_ERROR';
    let details;
    // Handle ApiError
    if (error instanceof ApiError) {
        statusCode = error.statusCode;
        errorMessage = error.message;
        errorCode = error.errorCode || 'API_ERROR';
        details = error.details;
    }
    // Handle standard Error
    else if (error instanceof Error) {
        errorMessage = error.message;
        // Map common error types to status codes
        if (error.message.includes('Unauthorized')) {
            statusCode = 401;
            errorCode = 'UNAUTHORIZED';
        }
        else if (error.message.includes('Forbidden')) {
            statusCode = 403;
            errorCode = 'FORBIDDEN';
        }
        else if (error.message.includes('Not found') || error.message.includes('ENOENT')) {
            statusCode = 404;
            errorCode = 'NOT_FOUND';
        }
        else if (error.message.includes('Validation')) {
            statusCode = 400;
            errorCode = 'VALIDATION_ERROR';
        }
        else if (error.message.includes('Timeout')) {
            statusCode = 504;
            errorCode = 'GATEWAY_TIMEOUT';
        }
        else if (error.message.includes('ECONNREFUSED')) {
            statusCode = 503;
            errorCode = 'SERVICE_UNAVAILABLE';
        }
    }
    // Capture in monitoring system
    const errorId = (0, monitoring_1.captureException)(error, {
        statusCode,
        errorCode,
        userId,
        requestId: context.invocationId
    }, {
        errorType: error instanceof ApiError ? 'api_error' : 'unknown_error'
    });
    // Log error
    errors_1.Logger.error(context, `${errorCode}: ${errorMessage}`, error);
    // Add breadcrumb for debugging
    (0, monitoring_1.addBreadcrumb)(errorMessage, { statusCode, errorCode, userId }, 'error');
    return {
        statusCode,
        body: {
            success: false,
            error: errorCode,
            message: errorMessage,
            ...(errorId && { errorId }),
            ...(details && { details })
        }
    };
}
exports.createErrorResponse = createErrorResponse;
/**
 * Handle async endpoint with error handling
 * Usage: return handleEndpoint(async () => { ... }, context)
 */
async function handleEndpoint(fn, context, userId) {
    try {
        return await fn();
    }
    catch (error) {
        const { statusCode, body } = createErrorResponse(error, context, userId);
        return {
            status: statusCode,
            jsonBody: body
        };
    }
}
exports.handleEndpoint = handleEndpoint;
/**
 * Validation error helper
 */
function validationError(field, message) {
    return new ApiError(400, `Validation error: ${message}`, 'VALIDATION_ERROR', {
        field,
        message
    });
}
exports.validationError = validationError;
/**
 * Authorization error helper
 */
function unauthorizedError(message = 'Authentication required') {
    return new ApiError(401, message, 'UNAUTHORIZED');
}
exports.unauthorizedError = unauthorizedError;
/**
 * Forbidden error helper
 */
function forbiddenError(message = 'Access denied') {
    return new ApiError(403, message, 'FORBIDDEN');
}
exports.forbiddenError = forbiddenError;
/**
 * Not found error helper
 */
function notFoundError(resource) {
    return new ApiError(404, `${resource} not found`, 'NOT_FOUND');
}
exports.notFoundError = notFoundError;
/**
 * Service error helper
 */
function serviceError(service, message) {
    return new ApiError(503, `${service} is temporarily unavailable: ${message}`, 'SERVICE_UNAVAILABLE');
}
exports.serviceError = serviceError;
//# sourceMappingURL=errorHandler.js.map