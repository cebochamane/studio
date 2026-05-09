import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@azure/functions', () => ({
  app: {
    http: vi.fn()
  }
}));

const authMock = vi.fn();

vi.mock('@shared/auth', () => ({
  authenticateRequest: authMock
}));

vi.mock('@shared/db', () => ({
  executeDb: vi.fn(),
  queryDb: vi.fn(),
  queryOneDb: vi.fn()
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

describe('flashcards auto-generate', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockReturnValue({ userId: 'user-1' });
  });

  it('returns 400 when sourceId is missing', async () => {
    const { autoGenerateFlashcardsHandler } = await import('../src/functions/flashcards/generate');

    const request = {
      method: 'POST',
      json: vi.fn().mockResolvedValue({ subject: 'Biology' })
    } as any;

    const context = { log: vi.fn(), warn: vi.fn(), error: vi.fn() } as any;

    const response = await autoGenerateFlashcardsHandler(request, context);

    expect(response.status).toBe(400);
    expect((response.jsonBody as any).success).toBe(false);
    expect((response.jsonBody as any).error.code).toBe('VALIDATION_ERROR');
  });
});
