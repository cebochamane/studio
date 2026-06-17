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
  queryDb: vi.fn()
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

describe('sources search', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockReturnValue({ userId: 'user-1' });
  });

  it('returns empty data when q is blank', async () => {
    const { sourcesSearchHandler } = await import('../src/functions/sources/search');

    const request = {
      method: 'GET',
      query: new URLSearchParams('q=')
    } as any;

    const context = { log: vi.fn(), warn: vi.fn(), error: vi.fn() } as any;

    const response = await sourcesSearchHandler(request, context);

    expect(response.status).toBe(200);
    expect((response.jsonBody as any).success).toBe(true);
    expect((response.jsonBody as any).data).toEqual([]);
  });
});
