/**
 * Production-grade error handling and logging utilities
 * Handles all error types, Sentry integration, and consistent error responses
 */

import { InvocationContext } from '@azure/functions';

// ==================== Error Classes ====================

export class CustomError extends Error {
  public readonly errorId: string;
  public readonly timestamp: Date;
  public readonly context: Record<string, any>;

  constructor(
    public statusCode: number,
    public message: string,
    public code: string = 'INTERNAL_ERROR',
    details?: unknown,
    context?: Record<string, any>
  ) {
    super(message);
    this.name = 'CustomError';
    this.errorId = `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    this.timestamp = new Date();
    this.context = { ...context, details };
    Object.setPrototypeOf(this, CustomError.prototype);
  }
}

export class ValidationError extends CustomError {
  constructor(message: string, details?: unknown, context?: Record<string, any>) {
    super(400, message, 'VALIDATION_ERROR', details, context);
    this.name = 'ValidationError';
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

export class NotFoundError extends CustomError {
  constructor(message: string, context?: Record<string, any>) {
    super(404, message, 'NOT_FOUND', undefined, context);
    this.name = 'NotFoundError';
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

export class UnauthorizedError extends CustomError {
  constructor(message: string = 'Unauthorized', context?: Record<string, any>) {
    super(401, message, 'UNAUTHORIZED', undefined, context);
    this.name = 'UnauthorizedError';
    Object.setPrototypeOf(this, UnauthorizedError.prototype);
  }
}

export class ForbiddenError extends CustomError {
  constructor(message: string = 'Forbidden', context?: Record<string, any>) {
    super(403, message, 'FORBIDDEN', undefined, context);
    this.name = 'ForbiddenError';
    Object.setPrototypeOf(this, ForbiddenError.prototype);
  }
}

export class ConflictError extends CustomError {
  constructor(message: string, context?: Record<string, any>) {
    super(409, message, 'CONFLICT', undefined, context);
    this.name = 'ConflictError';
    Object.setPrototypeOf(this, ConflictError.prototype);
  }
}

export class RateLimitError extends CustomError {
  constructor(message: string = 'Too many requests', retryAfter?: number) {
    super(429, message, 'RATE_LIMIT_EXCEEDED', { retryAfter });
    this.name = 'RateLimitError';
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

export class ServiceError extends CustomError {
  constructor(message: string, details?: unknown, context?: Record<string, any>) {
    super(500, message, 'SERVICE_ERROR', details, context);
    this.name = 'ServiceError';
    Object.setPrototypeOf(this, ServiceError.prototype);
  }
}

export class TimeoutError extends CustomError {
  constructor(message: string = 'Request timeout', context?: Record<string, any>) {
    super(504, message, 'TIMEOUT', undefined, context);
    this.name = 'TimeoutError';
    Object.setPrototypeOf(this, TimeoutError.prototype);
  }
}

// ==================== Logger ====================

export class Logger {
  private static readonly isDev = process.env.NODE_ENV !== 'production';

  static info(context: InvocationContext, message: string, data?: unknown) {
    const logEntry = this.formatLog('INFO', message, data);
    context.log(logEntry);
  }

  static warn(context: InvocationContext, message: string, data?: unknown) {
    const logEntry = this.formatLog('WARN', message, data);
    context.warn(logEntry);
  }

  static error(context: InvocationContext, message: string, error?: unknown) {
    const errorInfo = this.formatError(error);
    const logEntry = this.formatLog('ERROR', message, errorInfo);
    context.error(logEntry);
  }

  static debug(context: InvocationContext, message: string, data?: unknown) {
    if (this.isDev) {
      const logEntry = this.formatLog('DEBUG', message, data);
      context.log(logEntry);
    }
  }

  private static formatLog(level: string, message: string, data?: unknown): string {
    const timestamp = new Date().toISOString();
    const dataStr = data ? ` | ${JSON.stringify(data)}` : '';
    return `[${timestamp}] [${level}] ${message}${dataStr}`;
  }

  private static formatError(error: unknown): Record<string, any> {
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

// ==================== Error Handler ====================

export function handleError(error: unknown, context?: Record<string, any>): {
  statusCode: number;
  body: any;
} {
  if (error instanceof CustomError) {
    const body: any = {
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
