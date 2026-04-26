/**
 * Error handling and logging utilities
 */

import { InvocationContext } from '@azure/functions';

export class CustomError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public details?: unknown
  ) {
    super(message);
    this.name = 'CustomError';
  }
}

export class ValidationError extends CustomError {
  constructor(message: string, details?: unknown) {
    super(400, message, details);
    this.name = 'ValidationError';
  }
}

export class NotFoundError extends CustomError {
  constructor(message: string) {
    super(404, message);
    this.name = 'NotFoundError';
  }
}

export class UnauthorizedError extends CustomError {
  constructor(message: string = 'Unauthorized') {
    super(401, message);
    this.name = 'UnauthorizedError';
  }
}

export class ConflictError extends CustomError {
  constructor(message: string) {
    super(409, message);
    this.name = 'ConflictError';
  }
}

export class ServiceError extends CustomError {
  constructor(message: string, details?: unknown) {
    super(500, message, details);
    this.name = 'ServiceError';
  }
}

export class Logger {
  static info(context: InvocationContext, message: string, data?: unknown) {
    context.log(`[INFO] ${message}`, data ? JSON.stringify(data) : '');
  }

  static warn(context: InvocationContext, message: string, data?: unknown) {
    context.warn(`[WARN] ${message}`, data ? JSON.stringify(data) : '');
  }

  static error(context: InvocationContext, message: string, error?: unknown) {
    context.error(`[ERROR] ${message}`, error ? JSON.stringify(error) : '');
  }
}

export function handleError(error: unknown): { statusCode: number; body: any } {
  if (error instanceof CustomError) {
    const body: any = {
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
