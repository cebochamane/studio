import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@azure/functions', () => ({
  app: {
    http: vi.fn()
  }
}));

const authMock = vi.fn();
const executeDbMock = vi.fn();
const queryDbMock = vi.fn();
const queryOneDbMock = vi.fn();

vi.mock('@shared/auth', () => ({
  authenticateRequest: authMock
}));

vi.mock('@shared/db', () => ({
  executeDb: executeDbMock,
  queryDb: queryDbMock,
  queryOneDb: queryOneDbMock
}));

vi.mock('@shared/errors', async () => {
  const actual = await vi.importActual<typeof import('../src/shared/errors')>('../src/shared/errors');
  return {
    ...actual,
    Logger: {
      info: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      debug: vi.fn()
    }
  };
});

describe('flashcards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockReturnValue({ userId: 'user-1' });
  });

  it('calculateNextReview should reset interval for low quality', async () => {
    const { calculateNextReview } = await import('../src/functions/flashcards/index');

    const result = calculateNextReview(
      {
        interval: 8,
        easeFactor: 2.5,
        lastReviewDate: new Date().toISOString()
      },
      2
    );

    expect(result.interval).toBe(1);
    expect(result.easeFactor).toBeGreaterThanOrEqual(1.3);
    expect(result.easeFactor).toBeLessThanOrEqual(2.5);
    expect(new Date(result.nextReviewDate).getTime()).toBeGreaterThan(Date.now() - 1000);
  });

  it('calculateNextReview should move from interval 1 to 3 for good quality', async () => {
    const { calculateNextReview } = await import('../src/functions/flashcards/index');

    const result = calculateNextReview(
      {
        interval: 1,
        easeFactor: 2.5,
        lastReviewDate: new Date().toISOString()
      },
      4
    );

    expect(result.interval).toBe(3);
  });

  it('flashcardsHandler should return 400 for invalid POST body', async () => {
    const { flashcardsHandler } = await import('../src/functions/flashcards/index');

    const request = {
      method: 'POST',
      query: new URLSearchParams(),
      json: vi.fn().mockResolvedValue({})
    } as any;

    const context = { log: vi.fn(), warn: vi.fn(), error: vi.fn() } as any;

    const response = await flashcardsHandler(request, context);

    expect(response.status).toBe(400);
    expect((response.jsonBody as any).success).toBe(false);
    expect((response.jsonBody as any).error.code).toBe('VALIDATION_ERROR');
  });
});
