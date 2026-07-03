/**
 * Simple 3-state circuit breaker (CLOSED → OPEN → HALF_OPEN → CLOSED).
 *
 * Wraps calls to downstream services (e.g. the FastAPI AI Engine) so that
 * repeated failures don't cascade into function timeouts and wasted quota.
 *
 * States:
 *   CLOSED     — normal operation, failures are counted
 *   OPEN       — all calls rejected immediately for `resetTimeoutMs`
 *   HALF_OPEN  — one trial call allowed; success closes the breaker,
 *                failure re-opens it for another `resetTimeoutMs`
 */

type State = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export class CircuitBreaker {
  private state: State = 'CLOSED';
  private failureCount = 0;
  private lastFailureTime = 0;

  constructor(
    private readonly threshold: number = 5,
    private readonly resetTimeoutMs: number = 30_000
  ) {}

  async call<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() - this.lastFailureTime >= this.resetTimeoutMs) {
        this.state = 'HALF_OPEN';
      } else {
        throw new Error('Circuit breaker OPEN — downstream service unavailable. Try again shortly.');
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      this.onFailure();
      throw err;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();
    if (this.state === 'HALF_OPEN' || this.failureCount >= this.threshold) {
      this.state = 'OPEN';
    }
  }

  get currentState(): State {
    return this.state;
  }

  reset(): void {
    this.state = 'CLOSED';
    this.failureCount = 0;
    this.lastFailureTime = 0;
  }
}

/** Singleton breaker for calls to the FastAPI AI Engine. */
export const aiEngineBreaker = new CircuitBreaker(5, 30_000);
