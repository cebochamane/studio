import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError, NotFoundError } from '@shared/errors';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { sendToNamedQueue } from '@shared/queue';
import { envConfig } from '@shared/env';
import { withRetry } from '@shared/retry';

// ── Types ─────────────────────────────────────────────────────────────────────

interface CreateJobRequest {
  title: string;
  sourceIds: string[];   // IDs from the Sources table — text already extracted
  hostVoice?: string;    // Azure TTS voice name; default en-US-AriaNeural
  guestVoice?: string;   // Azure TTS voice name; default en-US-DavisNeural
  // NOTE: raw file bytes are NOT accepted here yet — that path requires the
  // /api/documents/extract endpoint (doc-intelligence backend) which is not
  // yet implemented. Upload files to Sources first, then reference their IDs.
}

interface JobStatusRow {
  id: string;
  title: string;
  status: string | null;
  stage: string | null;
  audioUrl: string | null;
  processingError: string | null;
  createdAt: string;
  updatedAt: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function podcastQueueName(): string {
  return envConfig.getOptional('podcastQueueName') ?? 'process-podcasts';
}

// ── POST /api/podcasts/from-docs ───────────────────────────────────────────────
//
// Creates a job record (status = 'queued'), enqueues the job_id, and returns
// immediately. The worker (processPodcastQueue) does all the heavy lifting.

async function createPodcastJobHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'podcastFromDocs/create - started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;
    const body = (await request.json()) as CreateJobRequest;

    if (!body.title?.trim()) throw new ValidationError('title is required');
    if (!Array.isArray(body.sourceIds) || body.sourceIds.length === 0) {
      throw new ValidationError('sourceIds must be a non-empty array');
    }
    if (body.sourceIds.length > 10) {
      throw new ValidationError('Maximum 10 sources per podcast');
    }

    // Verify all sourceIds exist and belong to this user
    const placeholders = body.sourceIds.map((_, i) => `@id${i}`).join(', ');
    const params: Record<string, string> = { userId };
    body.sourceIds.forEach((id, i) => { params[`id${i}`] = id; });

    const found = await queryDb<{ id: string }>(
      `SELECT id FROM Sources WHERE userId = @userId AND id IN (${placeholders})`,
      params
    );

    if (found.length !== body.sourceIds.length) {
      throw new NotFoundError('One or more sourceIds not found or do not belong to you');
    }

    const jobId = uuidv4();
    const now = new Date().toISOString();

    // Insert the Podcasts row with status='queued' — all pipeline columns NULL
    // except sourceIds, which the worker needs to load the source content.
    await withRetry(
      () => executeDb(
        `INSERT INTO Podcasts
           (id, userId, title, status, stage, sourceIds,
            script, audioUrl, voiceName, estimatedDuration, createdAt, updatedAt)
         VALUES
           (@id, @userId, @title, 'queued', NULL, @sourceIds,
            '', NULL, @voiceName, 0, @createdAt, @updatedAt)`,
        {
          id: jobId,
          userId,
          title: body.title.trim(),
          sourceIds: JSON.stringify(body.sourceIds),
          // Store the host/guest voice choice as a JSON pair in voiceName column
          voiceName: JSON.stringify({
            host: body.hostVoice ?? 'en-US-AriaNeural',
            guest: body.guestVoice ?? 'en-US-DavisNeural',
          }),
          createdAt: now,
          updatedAt: now,
        }
      ),
      { maxAttempts: 3, shouldRetry: (e) => !e.message.includes('UNIQUE') }
    );

    // Enqueue — do after DB write so the worker can always find the row
    await withRetry(
      () => sendToNamedQueue(podcastQueueName(), { jobId, userId }),
      {
        maxAttempts: 3,
        shouldRetry: (e) => e.message.includes('timeout') || e.message.includes('503'),
      }
    );

    Logger.info(context, `Podcast job queued: ${jobId}`);

    return {
      status: 202,
      jsonBody: {
        success: true,
        data: {
          jobId,
          status: 'queued',
          message: `Podcast generation queued. Poll GET /api/podcasts/status/${jobId} for progress.`,
        },
      },
    };
  } catch (error) {
    Logger.error(context, 'podcastFromDocs/create failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

// ── GET /api/podcasts/status/{jobId} ─────────────────────────────────────────
//
// Returns current status, active stage, audio_url (when complete), and error
// (when failed). Callers should poll every ~4 seconds until status is
// 'complete' or 'failed'.

async function getPodcastStatusHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'podcastFromDocs/status - started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;
    const jobId = request.params.jobId;

    if (!jobId) throw new ValidationError('jobId is required');

    const row = await queryOneDb<JobStatusRow>(
      `SELECT id, title, status, stage, audioUrl, processingError, createdAt, updatedAt
       FROM Podcasts
       WHERE id = @jobId AND userId = @userId`,
      { jobId, userId }
    );

    if (!row) throw new NotFoundError('Podcast job not found');

    return {
      status: 200,
      jsonBody: {
        success: true,
        data: {
          jobId: row.id,
          title: row.title,
          status: row.status ?? 'complete',  // NULL = legacy synchronous podcast
          stage: row.stage,
          audioUrl: row.audioUrl,
          error: row.processingError,
          createdAt: row.createdAt,
          updatedAt: row.updatedAt,
        },
      },
    };
  } catch (error) {
    Logger.error(context, 'podcastFromDocs/status failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

// ── Route registration ────────────────────────────────────────────────────────

app.http('podcastFromDocs', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: createPodcastJobHandler,
  route: 'podcasts/from-docs',
});

app.http('podcastJobStatus', {
  methods: ['GET'],
  authLevel: 'anonymous',
  handler: getPodcastStatusHandler,
  route: 'podcasts/status/{jobId}',
});
