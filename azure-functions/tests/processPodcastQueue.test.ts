/**
 * Tests for the processPodcastQueue worker.
 *
 * What we're verifying:
 *   1. A job with checkpoint.ingest + checkpoint.draft already saved resumes
 *      at factcheck — OpenAI NOT called, Claude IS called, TTS IS called.
 *   2. status='complete' → immediate exit, no AI calls.
 *   3. status='failed'   → immediate exit, no AI calls.
 *   4. Fresh job (no checkpoint) → all four stages run in order.
 *   5. Invalid queue message → consumed without throwing.
 *   6. Missing DB row → consumed without throwing.
 */

import { vi, describe, it, expect, beforeEach } from 'vitest';
import type { InvocationContext } from '@azure/functions';

// ── Module mocks ──────────────────────────────────────────────────────────────
// vi.mock() calls are hoisted before imports. Factory functions must be
// self-contained — they cannot close over module-level variables.

vi.mock('@shared/db', () => ({
  executeDb: vi.fn().mockResolvedValue(undefined),
  queryOneDb: vi.fn(),
  queryDb: vi.fn(),
}));

vi.mock('@shared/claude', () => ({
  factcheckPodcastScript: vi.fn().mockResolvedValue('[Host]: Corrected.\n[Guest]: Indeed.'),
}));

vi.mock('@shared/tts', () => ({
  synthesizeMultiHostToAudio: vi.fn().mockResolvedValue(Buffer.from('FAKE_AUDIO')),
}));

vi.mock('@shared/blob', () => ({
  uploadToContainer: vi.fn().mockResolvedValue('https://blob/podcasts/user-1/job-1.mp3'),
}));

vi.mock('@shared/env', () => ({
  envConfig: {
    get: vi.fn().mockReturnValue('test-value'),
    getOptional: vi.fn().mockReturnValue('test-value'),
  },
}));

// Silence the app.storageQueue() registration side-effect on module load
vi.mock('@azure/functions', () => ({
  app: { storageQueue: vi.fn() },
}));

vi.mock('@azure/openai', () => ({
  // Must use a regular function (not arrow) so `new OpenAIClient()` works
  OpenAIClient: vi.fn().mockImplementation(function () {
    return {
      getChatCompletions: vi.fn().mockResolvedValue({
        choices: [{ message: { content: '[Host]: Hello!\n[Guest]: Hi there!' } }],
      }),
    };
  }),
  AzureKeyCredential: vi.fn().mockImplementation(function () { return {}; }),
}));

// ── Imports resolve after mocks are in place ──────────────────────────────────

import { executeDb, queryOneDb, queryDb } from '@shared/db';
import { factcheckPodcastScript } from '@shared/claude';
import { synthesizeMultiHostToAudio } from '@shared/tts';
import { uploadToContainer } from '@shared/blob';
import { OpenAIClient } from '@azure/openai';
import { processPodcastQueueHandler } from '../src/functions/processPodcastQueue/index';

// ── Helpers ───────────────────────────────────────────────────────────────────

function makeContext(): InvocationContext {
  return {
    log: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    trace: vi.fn(),
  } as unknown as InvocationContext;
}

function makeQueueItem(jobId: string, userId: string): string {
  return Buffer.from(JSON.stringify({ jobId, userId })).toString('base64');
}

type JobOverrides = Partial<{
  id: string;
  userId: string;
  title: string;
  status: string | null;
  stage: string | null;
  checkpoint: string | null;
  sourceIds: string | null;
  voiceName: string | null;
}>;

function makeJobRow(overrides: JobOverrides = {}) {
  return {
    id: 'job-1',
    userId: 'user-1',
    title: 'Test Podcast',
    status: 'processing',
    stage: null,
    checkpoint: null,
    sourceIds: JSON.stringify(['src-1']),
    voiceName: JSON.stringify({ host: 'en-US-AriaNeural', guest: 'en-US-DavisNeural' }),
    ...overrides,
  };
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('processPodcastQueue worker', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(executeDb).mockResolvedValue(undefined);
  });

  // ── Test 1: Resume from checkpoint ───────────────────────────────────────
  it('resumes from checkpoint — skips ingest+draft, runs factcheck+synthesize', async () => {
    const existingCheckpoint = {
      ingest: 'Source material about photosynthesis.',
      draft: '[Host]: Today we discuss photosynthesis.\n[Guest]: Great topic!',
    };

    vi.mocked(queryOneDb).mockResolvedValue(
      makeJobRow({
        status: 'processing',
        checkpoint: JSON.stringify(existingCheckpoint),
      })
    );

    await processPodcastQueueHandler(makeQueueItem('job-1', 'user-1'), makeContext());

    // OpenAI must NOT be called — draft was already in the checkpoint
    expect(vi.mocked(OpenAIClient)).not.toHaveBeenCalled();

    // Sources table must NOT be queried — ingest was already in the checkpoint
    expect(vi.mocked(queryDb)).not.toHaveBeenCalled();

    // Claude factcheck MUST have been called with the checkpointed draft + ingest
    expect(vi.mocked(factcheckPodcastScript)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(factcheckPodcastScript)).toHaveBeenCalledWith(
      existingCheckpoint.draft,
      existingCheckpoint.ingest
    );

    // TTS synthesis MUST run
    expect(vi.mocked(synthesizeMultiHostToAudio)).toHaveBeenCalledTimes(1);

    // Blob upload MUST run with the expected deterministic path
    expect(vi.mocked(uploadToContainer)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(uploadToContainer)).toHaveBeenCalledWith(
      'podcasts',
      'user-1/job-1.mp3',
      expect.any(Buffer),
      'audio/mpeg'
    );

    // Final DB write MUST mark the job complete
    const completionCall = vi.mocked(executeDb).mock.calls.find(
      (args) => typeof args[0] === 'string' && (args[0] as string).includes("status = 'complete'")
    );
    expect(completionCall).toBeDefined();
  });

  // ── Test 2: Already complete → no-op ─────────────────────────────────────
  it('exits immediately when status is already complete — no AI calls', async () => {
    vi.mocked(queryOneDb).mockResolvedValue(makeJobRow({ status: 'complete' }));

    await processPodcastQueueHandler(makeQueueItem('job-1', 'user-1'), makeContext());

    expect(vi.mocked(OpenAIClient)).not.toHaveBeenCalled();
    expect(vi.mocked(factcheckPodcastScript)).not.toHaveBeenCalled();
    expect(vi.mocked(synthesizeMultiHostToAudio)).not.toHaveBeenCalled();
    expect(vi.mocked(uploadToContainer)).not.toHaveBeenCalled();
    // No DB writes — only the initial queryOneDb read occurred
    expect(vi.mocked(executeDb)).not.toHaveBeenCalled();
  });

  // ── Test 3: Already failed → no-op ───────────────────────────────────────
  it('exits immediately when status is already failed — no AI calls', async () => {
    vi.mocked(queryOneDb).mockResolvedValue(makeJobRow({ status: 'failed', stage: 'draft' }));

    await processPodcastQueueHandler(makeQueueItem('job-1', 'user-1'), makeContext());

    expect(vi.mocked(OpenAIClient)).not.toHaveBeenCalled();
    expect(vi.mocked(factcheckPodcastScript)).not.toHaveBeenCalled();
    expect(vi.mocked(synthesizeMultiHostToAudio)).not.toHaveBeenCalled();
    expect(vi.mocked(uploadToContainer)).not.toHaveBeenCalled();
    expect(vi.mocked(executeDb)).not.toHaveBeenCalled();
  });

  // ── Test 4: Fresh job — all four stages ──────────────────────────────────
  it('runs all four stages in order for a fresh job (no checkpoint)', async () => {
    vi.mocked(queryOneDb).mockResolvedValue(
      makeJobRow({ status: 'queued', checkpoint: null })
    );
    vi.mocked(queryDb).mockResolvedValue([
      { id: 'src-1', title: 'Lecture 1', content: 'Photosynthesis is the process...' },
    ]);

    await processPodcastQueueHandler(makeQueueItem('job-1', 'user-1'), makeContext());

    // Ingest: Sources queried
    expect(vi.mocked(queryDb)).toHaveBeenCalledTimes(1);

    // Draft: OpenAI client constructed and getChatCompletions called on the instance
    expect(vi.mocked(OpenAIClient)).toHaveBeenCalledTimes(1);
    const openaiInstance = vi.mocked(OpenAIClient).mock.results[0]?.value;
    expect(openaiInstance?.getChatCompletions).toHaveBeenCalledTimes(1);

    // Factcheck: Claude called
    expect(vi.mocked(factcheckPodcastScript)).toHaveBeenCalledTimes(1);

    // Synthesize: TTS called + blob uploaded
    expect(vi.mocked(synthesizeMultiHostToAudio)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(uploadToContainer)).toHaveBeenCalledTimes(1);

    // At least 3 checkpoint saves (ingest, draft, factcheck)
    const checkpointSaves = vi.mocked(executeDb).mock.calls.filter(
      (args) =>
        typeof args[0] === 'string' &&
        (args[0] as string).includes('checkpoint = @checkpoint')
    );
    expect(checkpointSaves.length).toBeGreaterThanOrEqual(3);

    // Final completion write
    const completionCall = vi.mocked(executeDb).mock.calls.find(
      (args) =>
        typeof args[0] === 'string' &&
        (args[0] as string).includes("status = 'complete'")
    );
    expect(completionCall).toBeDefined();
  });

  // ── Test 5: Invalid queue message → consumed without throwing ─────────────
  it('consumes an invalid queue message without throwing', async () => {
    await expect(
      processPodcastQueueHandler('not-valid-base64-json', makeContext())
    ).resolves.toBeUndefined();

    expect(vi.mocked(queryOneDb)).not.toHaveBeenCalled();
  });

  // ── Test 6: Missing job row → consumed without throwing ───────────────────
  it('handles a missing job row gracefully', async () => {
    vi.mocked(queryOneDb).mockResolvedValue(null);

    await expect(
      processPodcastQueueHandler(makeQueueItem('ghost-job', 'user-1'), makeContext())
    ).resolves.toBeUndefined();

    expect(vi.mocked(factcheckPodcastScript)).not.toHaveBeenCalled();
    expect(vi.mocked(synthesizeMultiHostToAudio)).not.toHaveBeenCalled();
  });
});
