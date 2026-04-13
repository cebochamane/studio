/**
 * Custom Error Classes and Error Handling
 */

export class UhamboError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public details?: any
  ) {
    super(message);
    this.name = 'UhamboError';
  }
}

export class ValidationError extends UhamboError {
  constructor(message: string, details?: any) {
    super(400, message, details);
    this.name = 'ValidationError';
  }
}

export class DatabaseError extends UhamboError {
  constructor(message: string, details?: any) {
    super(500, message, details);
    this.name = 'DatabaseError';
  }
}

export class StorageError extends UhamboError {
  constructor(message: string, details?: any) {
    super(500, message, details);
    this.name = 'StorageError';
  }
}

export class NotFoundError extends UhamboError {
  constructor(message: string = 'Resource not found', details?: any) {
    super(404, message, details);
    this.name = 'NotFoundError';
  }
}

export class UnauthorizedError extends UhamboError {
  constructor(message: string = 'Unauthorized', details?: any) {
    super(401, message, details);
    this.name = 'UnauthorizedError';
  }
}

export class ConflictError extends UhamboError {
  constructor(message: string, details?: any) {
    super(409, message, details);
    this.name = 'ConflictError';
  }
}

export class TranscriptionError extends UhamboError {
  constructor(message: string, details?: any) {
    super(500, message, details);
    this.name = 'TranscriptionError';
  }
}

export class AIProcessingError extends UhamboError {
  constructor(message: string, details?: any) {
    super(500, message, details);
    this.name = 'AIProcessingError';
  }
}

export class Logger {
  static log(context: any, level: 'info' | 'warn' | 'error', message: string, data?: any): void {
    const timestamp = new Date().toISOString();
    const logEntry = {
      timestamp,
      level,
      message,
      ...(data && { data })
    };

    if (context?.log) {
      context.log(JSON.stringify(logEntry));
    } else {
      console.log(JSON.stringify(logEntry));
    }
  }

  static info(context: any, message: string, data?: any): void {
    this.log(context, 'info', message, data);
  }

  static warn(context: any, message: string, data?: any): void {
    this.log(context, 'warn', message, data);
  }

  static error(context: any, message: string, error?: any): void {
    const errorData = error instanceof Error ? 
      { message: error.message, stack: error.stack } : 
      error;
    this.log(context, 'error', message, errorData);
  }
}

export function handleError(error: any): { statusCode: number; status: string; error: string; details?: any } {
  if (error instanceof UhamboError) {
    return {
      statusCode: error.statusCode,
      status: 'error',
      error: error.message,
      details: error.details
    };
  }

  const statusCode = error?.statusCode || 500;
  return {
    statusCode,
    status: 'error',
    error: error?.message || 'An unexpected error occurred',
    details: error?.details
  };
}
