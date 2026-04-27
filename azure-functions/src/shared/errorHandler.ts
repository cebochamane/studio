/**
 * Centralized error response handling
 * Ensures consistent error responses across all endpoints
 */

import { HttpResponseInit } from '@azure/functions';
import { InvocationContext } from '@azure/functions';
import { captureException, addBreadcrumb } from './monitoring';
import { Logger } from './errors';

export class ApiError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public errorCode?: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Standard error response format
 */
export interface ErrorResponse {
  success: false;
  error: string;
  message: string;
  errorCode?: string;
  errorId?: string; // For user to reference in support requests
  details?: Record<string, any>;
}

/**
 * Create standardized error response
 */
export function createErrorResponse(
  error: Error | ApiError | unknown,
  context: InvocationContext,
  userId?: string
): { statusCode: number; body: ErrorResponse } {
  let statusCode = 500;
  let errorMessage = 'Internal server error';
  let errorCode = 'INTERNAL_ERROR';
  let details: Record<string, any> | undefined;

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
    } else if (error.message.includes('Forbidden')) {
      statusCode = 403;
      errorCode = 'FORBIDDEN';
    } else if (error.message.includes('Not found') || error.message.includes('ENOENT')) {
      statusCode = 404;
      errorCode = 'NOT_FOUND';
    } else if (error.message.includes('Validation')) {
      statusCode = 400;
      errorCode = 'VALIDATION_ERROR';
    } else if (error.message.includes('Timeout')) {
      statusCode = 504;
      errorCode = 'GATEWAY_TIMEOUT';
    } else if (error.message.includes('ECONNREFUSED')) {
      statusCode = 503;
      errorCode = 'SERVICE_UNAVAILABLE';
    }
  }

  // Capture in monitoring system
  const errorId = captureException(error, {
    statusCode,
    errorCode,
    userId,
    requestId: context.invocationId
  }, {
    errorType: error instanceof ApiError ? 'api_error' : 'unknown_error'
  });

  // Log error
  Logger.error(context, `${errorCode}: ${errorMessage}`, error);

  // Add breadcrumb for debugging
  addBreadcrumb(
    errorMessage,
    { statusCode, errorCode, userId },
    'error'
  );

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

/**
 * Handle async endpoint with error handling
 * Usage: return handleEndpoint(async () => { ... }, context)
 */
export async function handleEndpoint(
  fn: () => Promise<{ statusCode: number; jsonBody: any }>,
  context: InvocationContext,
  userId?: string
): Promise<HttpResponseInit> {
  try {
    return await fn();
  } catch (error) {
    const { statusCode, body } = createErrorResponse(error, context, userId);
    return {
      status: statusCode,
      jsonBody: body
    };
  }
}

/**
 * Validation error helper
 */
export function validationError(field: string, message: string): ApiError {
  return new ApiError(400, `Validation error: ${message}`, 'VALIDATION_ERROR', {
    field,
    message
  });
}

/**
 * Authorization error helper
 */
export function unauthorizedError(message: string = 'Authentication required'): ApiError {
  return new ApiError(401, message, 'UNAUTHORIZED');
}

/**
 * Forbidden error helper
 */
export function forbiddenError(message: string = 'Access denied'): ApiError {
  return new ApiError(403, message, 'FORBIDDEN');
}

/**
 * Not found error helper
 */
export function notFoundError(resource: string): ApiError {
  return new ApiError(404, `${resource} not found`, 'NOT_FOUND');
}

/**
 * Service error helper
 */
export function serviceError(service: string, message: string): ApiError {
  return new ApiError(503, `${service} is temporarily unavailable: ${message}`, 'SERVICE_UNAVAILABLE');
}
