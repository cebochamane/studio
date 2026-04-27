/**
 * Timeout wrapper for async operations
 * Ensures no operation hangs indefinitely
 */

import { TimeoutError } from './errors';

export interface TimeoutOptions {
  timeoutMs: number;
  operationName?: string;
}

/**
 * Execute async function with timeout
 * Throws TimeoutError if operation exceeds timeout
 */
export async function withTimeout<T>(
  fn: () => Promise<T>,
  options: TimeoutOptions
): Promise<T> {
  const { timeoutMs, operationName = 'Operation' } = options;

  return Promise.race([
    fn(),
    new Promise<T>((_, reject) =>
      setTimeout(
        () =>
          reject(
            new TimeoutError(
              `${operationName} exceeded timeout of ${timeoutMs}ms`,
              { timeoutMs, operation: operationName }
            )
          ),
        timeoutMs
      )
    )
  ]);
}

/**
 * Commonly used timeout configurations
 */
export const TIMEOUTS = {
  // Database operations
  DATABASE_QUERY: 10000, // 10 seconds
  DATABASE_WRITE: 15000, // 15 seconds
  DATABASE_BULK: 30000, // 30 seconds

  // External API calls
  API_CALL: 30000, // 30 seconds
  OPENAI_CALL: 60000, // 60 seconds for LLM calls (they can be slow)
  SPEECH_CALL: 60000, // 60 seconds for speech-to-text
  ELEVENLABS_CALL: 30000, // 30 seconds for TTS

  // File operations
  FILE_UPLOAD: 120000, // 120 seconds for large file uploads
  FILE_DOWNLOAD: 60000, // 60 seconds for downloads

  // Queue operations
  QUEUE_SEND: 10000, // 10 seconds
  QUEUE_RECEIVE: 5000, // 5 seconds

  // Blob storage
  BLOB_UPLOAD: 60000, // 60 seconds
  BLOB_DOWNLOAD: 30000, // 30 seconds
  BLOB_DELETE: 10000 // 10 seconds
};

/**
 * Execute database operation with timeout
 */
export async function withDatabaseTimeout<T>(
  fn: () => Promise<T>,
  operationName: string = 'Database operation',
  isWrite: boolean = false
): Promise<T> {
  const timeoutMs = isWrite ? TIMEOUTS.DATABASE_WRITE : TIMEOUTS.DATABASE_QUERY;
  return withTimeout(fn, { timeoutMs, operationName });
}

/**
 * Execute external API call with timeout
 */
export async function withApiTimeout<T>(
  fn: () => Promise<T>,
  operationName: string = 'API call'
): Promise<T> {
  return withTimeout(fn, { timeoutMs: TIMEOUTS.API_CALL, operationName });
}

/**
 * Execute AI call with timeout (longer timeout for LLMs)
 */
export async function withAITimeout<T>(
  fn: () => Promise<T>,
  provider: string = 'AI provider'
): Promise<T> {
  return withTimeout(fn, { timeoutMs: TIMEOUTS.OPENAI_CALL, operationName: `${provider} call` });
}

/**
 * Execute speech-to-text with timeout
 */
export async function withSpeechTimeout<T>(
  fn: () => Promise<T>
): Promise<T> {
  return withTimeout(fn, { timeoutMs: TIMEOUTS.SPEECH_CALL, operationName: 'Speech-to-text' });
}

/**
 * Execute file operation with timeout
 */
export async function withFileTimeout<T>(
  fn: () => Promise<T>,
  operation: 'upload' | 'download' | 'delete' = 'upload'
): Promise<T> {
  const timeoutMs =
    operation === 'upload' ? TIMEOUTS.FILE_UPLOAD : operation === 'download' ? TIMEOUTS.FILE_DOWNLOAD : TIMEOUTS.BLOB_DELETE;
  return withTimeout(fn, { timeoutMs, operationName: `File ${operation}` });
}
