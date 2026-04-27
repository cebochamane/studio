/**
 * Request and response logging middleware
 * Logs all incoming requests and outgoing responses with performance metrics
 */

import { InvocationContext, HttpRequest } from '@azure/functions';
import { Logger } from './errors';

export interface RequestLogContext {
  requestId: string;
  method: string;
  url: string;
  startTime: number;
  userId?: string;
}

/**
 * Log incoming HTTP request
 */
export function logRequest(
  context: InvocationContext,
  request: HttpRequest,
  userId?: string
): RequestLogContext {
  const requestId = request.headers.get('x-request-id') || `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const method = request.method;
  const url = request.url;
  const startTime = Date.now();

  Logger.info(context, `[${method}] ${url}`, {
    requestId,
    method,
    path: url,
    userId,
    timestamp: new Date().toISOString()
  });

  return { requestId, method, url, startTime, userId };
}

/**
 * Log outgoing HTTP response with performance metrics
 */
export function logResponse(
  context: InvocationContext,
  logCtx: RequestLogContext,
  statusCode: number,
  responseSize?: number
): void {
  const duration = Date.now() - logCtx.startTime;
  const durationMs = `${duration}ms`;

  Logger.info(context, `[${logCtx.method}] ${logCtx.url} -> ${statusCode}`, {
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
    Logger.warn(context, `Slow response: ${logCtx.method} ${logCtx.url} took ${durationMs}`, {
      requestId: logCtx.requestId,
      duration
    });
  }
}

/**
 * Log database operation
 */
export function logDatabaseOperation(
  context: InvocationContext,
  operation: string,
  table: string,
  duration: number,
  success: boolean = true
): void {
  const status = success ? 'success' : 'error';
  Logger.info(context, `[DB] ${operation} on ${table} (${duration}ms)`, {
    operation,
    table,
    duration,
    status
  });

  if (duration > 500) {
    Logger.warn(context, `Slow database operation: ${operation} on ${table} took ${duration}ms`);
  }
}

/**
 * Log external API call
 */
export function logExternalCall(
  context: InvocationContext,
  provider: string,
  endpoint: string,
  method: string,
  duration: number,
  statusCode?: number,
  error?: string
): void {
  const status = error ? 'error' : 'success';

  Logger.info(context, `[${provider.toUpperCase()}] ${method} ${endpoint}`, {
    provider,
    endpoint,
    method,
    duration,
    statusCode,
    status,
    error
  });

  if (duration > 5000) {
    Logger.warn(context, `Slow external API call: ${provider} ${endpoint} took ${duration}ms`);
  }
}

/**
 * Log authentication event
 */
export function logAuthEvent(
  context: InvocationContext,
  event: 'login' | 'signup' | 'logout' | 'token_refresh' | 'token_validate',
  userId?: string,
  success: boolean = true,
  error?: string
): void {
  const status = success ? 'success' : 'failed';

  Logger.info(context, `[AUTH] ${event} - ${status}`, {
    event,
    userId,
    status,
    error,
    timestamp: new Date().toISOString()
  });
}

/**
 * Log file operation
 */
export function logFileOperation(
  context: InvocationContext,
  operation: 'upload' | 'download' | 'delete',
  fileSize?: number,
  duration?: number,
  error?: string
): void {
  const status = error ? 'failed' : 'success';

  Logger.info(context, `[FILE] ${operation} - ${status}`, {
    operation,
    fileSize,
    duration,
    status,
    error
  });
}

/**
 * Log AI operation
 */
export function logAIOperation(
  context: InvocationContext,
  operation: string,
  provider: string,
  duration: number,
  tokens?: { input: number; output: number },
  error?: string
): void {
  const status = error ? 'failed' : 'success';

  Logger.info(context, `[AI] ${operation} (${provider}) - ${status}`, {
    operation,
    provider,
    duration,
    tokens,
    status,
    error
  });
}
