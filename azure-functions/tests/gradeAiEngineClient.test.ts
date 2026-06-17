import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('GradeAiEngineClient', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });

  it('sends service token, forwarded user, and correlation id', async () => {
    vi.stubEnv('AZURE_SQL_CONNECTION_STRING', 'Server=localhost;Database=test;');
    vi.stubEnv('AZURE_STORAGE_CONNECTION_STRING', 'UseDevelopmentStorage=true');
    vi.stubEnv('AZURE_SPEECH_KEY', 'speech-key');
    vi.stubEnv('AZURE_SPEECH_REGION', 'eastus');
    vi.stubEnv('AZURE_OPENAI_API_KEY', 'openai-key');
    vi.stubEnv('AZURE_OPENAI_ENDPOINT', 'https://openai.example');
    vi.stubEnv('JWT_SECRET', 'jwt-secret');
    vi.stubEnv('AI_ENGINE_BASE_URL', 'https://ai.example');
    vi.stubEnv('AI_ENGINE_SERVICE_TOKEN', 'service-token');

    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({ current_average: 82 })
    } as any));
    (globalThis as any).fetch = fetchMock;

    const { GradeAiEngineClient } = await import('../src/services/gradeAiEngineClient');

    await GradeAiEngineClient.forecast(
      { course: { id: 'course-1' }, assessments: [], marks: [] },
      'Bearer user-1-token',
      'user-1',
      'corr-123'
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestInit = fetchMock.mock.calls[0][1] as RequestInit;
    const headers = requestInit.headers as Record<string, string>;
    expect(headers['X-Service-Token']).toBe('service-token');
    expect(headers['X-Forwarded-User']).toBe('user-1');
    expect(headers['X-Correlation-ID']).toBe('corr-123');
  });
});