/**
 * Sentry error monitoring and logging setup
 * Captures errors, performance, and provides distributed tracing
 */

import * as Sentry from '@sentry/node';
import { InvocationContext } from '@azure/functions';

interface SentryConfig {
  enabled: boolean;
  dsn?: string;
  environment?: string;
  tracesSampleRate?: number;
  debugLogging?: boolean;
}

/**
 * Initialize Sentry error monitoring
 */
export function initializeSentry(config: Partial<SentryConfig> = {}): void {
  const {
    enabled = process.env.SENTRY_ENABLED !== 'false',
    dsn = process.env.SENTRY_DSN,
    environment = process.env.NODE_ENV || 'development',
    tracesSampleRate = 0.1, // 10% of transactions
    debugLogging = environment !== 'production'
  } = config;

  if (!enabled || !dsn) {
    console.log('[Sentry] Disabled - no DSN configured');
    return;
  }

  Sentry.init({
    dsn,
    environment,
    tracesSampleRate,
    integrations: [
      new Sentry.Integrations.Http({ tracing: true })
    ],
    debug: debugLogging,
    maxBreadcrumbs: 50,
    maxValueLength: 1000,
    attachStacktrace: true,
    includeLocalVariables: environment !== 'production'
  });

  console.log(`[Sentry] Initialized for environment: ${environment}`);
}

/**
 * Capture exception to Sentry with context
 */
export function captureException(
  error: Error | unknown,
  context?: Record<string, any>,
  tags?: Record<string, string>
): string | null {
  if (!Sentry.getClient()) {
    return null; // Sentry not initialized
  }

  try {
    Sentry.captureException(error, {
      contexts: context ? { custom: context } : undefined,
      tags
    });

    // Return eventId for user reference ("An error occurred. ID: xxx")
    return Sentry.captureException(error)?.toString() || null;
  } catch (err) {
    console.error('[Sentry] Failed to capture exception:', err);
    return null;
  }
}

/**
 * Capture message (breadcrumb level)
 */
export function captureMessage(message: string, level: 'info' | 'warning' | 'error' = 'info'): void {
  if (!Sentry.getClient()) {
    return;
  }

  Sentry.captureMessage(message, level);
}

/**
 * Add breadcrumb for debugging
 */
export function addBreadcrumb(
  message: string,
  data?: Record<string, any>,
  category: string = 'default'
): void {
  if (!Sentry.getClient()) {
    return;
  }

  Sentry.addBreadcrumb({
    message,
    data,
    category,
    timestamp: Date.now() / 1000
  });
}

/**
 * Set user context for error tracking
 */
export function setUserContext(userId: string, email?: string): void {
  if (!Sentry.getClient()) {
    return;
  }

  Sentry.setUser({
    id: userId,
    email,
    ipAddress: '{{auto}}'
  });
}

/**
 * Clear user context
 */
export function clearUserContext(): void {
  if (!Sentry.getClient()) {
    return;
  }

  Sentry.setUser(null);
}

/**
 * Create span for performance monitoring
 */
export function startSpan(operationName: string): {
  end: () => void;
  setData: (key: string, value: any) => void;
} {
  if (!Sentry.getClient()) {
    return {
      end: () => {},
      setData: () => {}
    };
  }

  const transaction = Sentry.startTransaction({
    op: operationName,
    name: operationName
  });

  return {
    end: () => transaction.finish(),
    setData: (key, value) => transaction.setData(key, value)
  };
}

/**
 * Centralized error handler for Azure Functions
 * Logs to both Sentry and console
 */
export function handleFunctionError(
  error: Error | unknown,
  context: InvocationContext,
  userId?: string
): { statusCode: number; message: string; errorId?: string } {
  const errorMessage = error instanceof Error ? error.message : String(error);
  const errorStack = error instanceof Error ? error.stack : '';

  // Log to console
  context.error(`[ERROR] ${errorMessage}`, {
    stack: errorStack,
    userId
  });

  // Capture in Sentry
  const errorId = captureException(error, { context: context.invocationId, userId });

  // Return user-friendly error
  return {
    statusCode: 500,
    message: 'Internal server error',
    ...(errorId && { errorId })
  };
}

/**
 * Flush Sentry before shutdown (for graceful shutdown)
 */
export async function flushSentry(timeout: number = 2000): Promise<void> {
  if (!Sentry.getClient()) {
    return;
  }

  await Sentry.close(timeout);
}

export default {
  initializeSentry,
  captureException,
  captureMessage,
  addBreadcrumb,
  setUserContext,
  clearUserContext,
  startSpan,
  handleFunctionError,
  flushSentry
};
