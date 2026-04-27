/**
 * Retry logic for external service calls
 * Implements exponential backoff with jitter
 */

export interface RetryOptions {
  maxAttempts?: number;
  initialDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  jitterFactor?: number;
  timeoutMs?: number;
  shouldRetry?: (error: Error, attempt: number) => boolean;
}

const DEFAULT_RETRY_OPTIONS: RetryOptions = {
  maxAttempts: 3,
  initialDelayMs: 100,
  maxDelayMs: 5000,
  backoffMultiplier: 2,
  jitterFactor: 0.1,
  timeoutMs: 30000
};

/**
 * Calculate backoff delay with exponential backoff and jitter
 */
function calculateBackoffDelay(
  attempt: number,
  initialDelayMs: number,
  maxDelayMs: number,
  backoffMultiplier: number,
  jitterFactor: number
): number {
  // Exponential backoff: delay = initialDelay * (multiplier ^ attempt)
  const exponentialDelay = initialDelayMs * Math.pow(backoffMultiplier, attempt);
  const cappedDelay = Math.min(exponentialDelay, maxDelayMs);

  // Add jitter: random factor between -jitterFactor and +jitterFactor
  const jitter = cappedDelay * jitterFactor * (Math.random() * 2 - 1);
  return Math.max(0, cappedDelay + jitter);
}

/**
 * Sleep for specified milliseconds
 */
function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Default retry predicate - retry on common transient errors
 */
function defaultShouldRetry(error: Error, attempt: number): boolean {
  // Don't retry after max attempts
  if (attempt >= DEFAULT_RETRY_OPTIONS.maxAttempts!) {
    return false;
  }

  const message = error.message.toLowerCase();

  // Retry on network errors
  if (message.includes('econnrefused') || message.includes('econnreset')) {
    return true;
  }

  // Retry on timeout
  if (message.includes('timeout') || message.includes('timed out')) {
    return true;
  }

  // Retry on 5xx HTTP status
  if (message.includes('503') || message.includes('502') || message.includes('500')) {
    return true;
  }

  // Don't retry on 4xx client errors (except 429 rate limit)
  if (message.includes('400') || message.includes('401') || message.includes('403') || message.includes('404')) {
    return false;
  }

  // Retry on rate limiting (429)
  if (message.includes('429')) {
    return true;
  }

  return false; // Don't retry by default
}

/**
 * Execute async function with retry logic
 * @param fn - Async function to execute
 * @param options - Retry options
 * @returns Promise that resolves to function result or rejects after all retries exhausted
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const config = { ...DEFAULT_RETRY_OPTIONS, ...options };
  const {
    maxAttempts = 3,
    initialDelayMs = 100,
    maxDelayMs = 5000,
    backoffMultiplier = 2,
    jitterFactor = 0.1,
    shouldRetry = defaultShouldRetry,
    timeoutMs = 30000
  } = config;

  let lastError: Error | null = null;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      // Execute function with timeout
      return await Promise.race([
        fn(),
        new Promise<T>((_, reject) => 
          setTimeout(() => reject(new Error('Operation timeout')), timeoutMs)
        )
      ]);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Check if we should retry
      if (!shouldRetry(lastError, attempt)) {
        throw lastError;
      }

      // If this is the last attempt, throw
      if (attempt === maxAttempts - 1) {
        throw lastError;
      }

      // Calculate backoff and wait
      const delayMs = calculateBackoffDelay(
        attempt,
        initialDelayMs,
        maxDelayMs,
        backoffMultiplier,
        jitterFactor
      );

      await sleep(delayMs);
    }
  }

  // Should never reach here, but just in case
  throw lastError || new Error('Retry failed with unknown error');
}

/**
 * Retry a synchronous function with max attempts
 */
export async function withSyncRetry<T>(
  fn: () => T,
  options: RetryOptions = {}
): Promise<T> {
  return withRetry(() => Promise.resolve(fn()), options);
}

/**
 * Helper to create a retryable API call
 */
export async function retryableApiCall<T>(
  fn: () => Promise<T>,
  serviceName: string,
  options?: RetryOptions
): Promise<T> {
  try {
    return await withRetry(fn, {
      ...options,
      shouldRetry: (error, attempt) => {
        console.log(`[Retry] ${serviceName} attempt ${attempt + 1} failed: ${error.message}`);
        return defaultShouldRetry(error, attempt);
      }
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[Retry] ${serviceName} failed after all attempts: ${message}`);
    throw error;
  }
}

export default {
  withRetry,
  withSyncRetry,
  retryableApiCall,
  DEFAULT_RETRY_OPTIONS
};
