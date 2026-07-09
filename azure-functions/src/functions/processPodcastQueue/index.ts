import { app, InvocationContext } from '@azure/functions';
import { executeDb, queryOneDb, queryDb } from '@shared/db';
import { Logger } from '@shared/errors';
import { factcheckPodcastScript } from '@shared/claude';
import { synthesizeMultiHostToAudio } from '@shared/tts';
import { uploadToContainer } from '@shared/blob';
import { envConfig } from '@shared/env';
import { DocumentType, buildPodcastSystemPrompt } from '../../services/documentTypeDetector';

// ── Types ─────────────────────────────────────────────────────────────────────

interface PodcastJobMessage {
  jobId: string;
  userId: string;
}

interface PodcastJobRow {
  id: string;
  userId: string;
  title: string;
  status: string | null;
  stage: string | null;
  checkpoint: string | null;
  sourceIds: string | null;
  voiceName: string | null;  // JSON: {host:string, guest:string}
}

interface Checkpoint {
  ingest?: string;
  draft?: string;
  factcheck?: string;
  educationLevel?: string | null;
  documentTypes?: string[];
}

interface VoiceConfig {
  host: string;
  guest: string;
}

interface SourceRow {
  id: string;
  title: string;
  content: string;
  documentType?: string | null;
}

// ── Checkpoint helpers ─────────────────────────────────────────────────────────

function podcastQueueName(): string {
  return envConfig.getOptional('podcastQueueName') ?? 'process-podcasts';
}

async function saveCheckpoint(
  jobId: string,
  stage: string,
  checkpoint: Checkpoint
): Promise<void> {
  await executeDb(
    `UPDATE Podcasts
     SET stage = @stage, [checkpoint] = @checkpoint, updatedAt = @updatedAt
     WHERE id = @jobId`,
    {
      jobId,
      stage,
      checkpoint: JSON.stringify(checkpoint),
      updatedAt: new Date().toISOString(),
    }
  );
}

async function markFailed(jobId: string, stage: string, error: unknown): Promise<void> {
  const msg = error instanceof Error ? error.message : String(error);
  await executeDb(
    `UPDATE Podcasts
     SET status = 'failed', stage = @stage, processingError = @error, updatedAt = @updatedAt
     WHERE id = @jobId`,
    {
      jobId,
      stage,
      error: msg,
      updatedAt: new Date().toISOString(),
    }
  ).catch(() => {
    // Best-effort: if DB write fails we still need to surface the original error
  });
}

async function markComplete(jobId: string, audioUrl: string): Promise<void> {
  await executeDb(
    `UPDATE Podcasts
     SET status = 'complete', stage = NULL, audioUrl = @audioUrl,
         [checkpoint] = NULL, processingError = NULL, updatedAt = @updatedAt
     WHERE id = @jobId`,
    {
      jobId,
      audioUrl,
      updatedAt: new Date().toISOString(),
    }
  );
}

// ── Worker ────────────────────────────────────────────────────────────────────

export async function processPodcastQueueHandler(
  queueItem: unknown,
  context: InvocationContext
): Promise<void> {
  const startTime = Date.now();

  // ── Parse message ──────────────────────────────────────────────────────────
  let message: PodcastJobMessage;
  try {
    if (typeof queueItem === 'string') {
      message = JSON.parse(Buffer.from(queueItem, 'base64').toString('utf-8'));
    } else {
      message = queueItem as PodcastJobMessage;
    }
  } catch {
    Logger.error(context, 'processPodcastQueue: invalid queue message', queueItem);
    return; // Poison — consume without retrying
  }

  const { jobId, userId } = message;
  if (!jobId || !userId) {
    Logger.error(context, 'processPodcastQueue: missing jobId or userId', message);
    return;
  }

  Logger.info(context, `processPodcastQueue: picked up job ${jobId}`);

  // ── Load job record ────────────────────────────────────────────────────────
  const job = await queryOneDb<PodcastJobRow>(
    `SELECT id, userId, title, status, stage, [checkpoint], sourceIds, voiceName
     FROM Podcasts
     WHERE id = @jobId AND userId = @userId`,
    { jobId, userId }
  );

  if (!job) {
    Logger.error(context, `processPodcastQueue: job not found ${jobId}`);
    return; // Consume — no point retrying if the row is gone
  }

  // ── Idempotency guard ──────────────────────────────────────────────────────
  //
  // 'complete' → already done, consume message
  // 'failed'   → was permanently failed on a prior attempt; consume message
  //              (prevents Azure from infinitely retrying a known-bad job)
  // 'queued' | 'processing' | null → proceed

  if (job.status === 'complete') {
    Logger.info(context, `processPodcastQueue: job ${jobId} already complete — skipping`);
    return;
  }
  if (job.status === 'failed') {
    Logger.info(context, `processPodcastQueue: job ${jobId} previously failed — skipping`);
    return;
  }

  // Mark as in-progress so the status endpoint shows 'processing' immediately
  await executeDb(
    `UPDATE Podcasts SET status = 'processing', updatedAt = @updatedAt WHERE id = @jobId`,
    { jobId, updatedAt: new Date().toISOString() }
  );

  // Parse persisted checkpoint (stages already completed on a prior attempt)
  const checkpoint: Checkpoint = job.checkpoint ? JSON.parse(job.checkpoint) : {};

  const voices: VoiceConfig = (() => {
    try {
      return job.voiceName ? JSON.parse(job.voiceName) : {};
    } catch {
      return {};
    }
  })();
  const hostVoice = voices.host ?? 'en-US-AriaNeural';
  const guestVoice = voices.guest ?? 'en-US-DavisNeural';

  // ── Stage 1: INGEST ────────────────────────────────────────────────────────
  //
  // Load text content from all referenced Sources records. If this stage is
  // already in the checkpoint, skip it.

  if (!checkpoint.ingest) {
    Logger.info(context, `[${jobId}] Stage: ingest`);

    let sourceText: string;
    try {
      const sourceIds: string[] = job.sourceIds ? JSON.parse(job.sourceIds) : [];
      if (sourceIds.length === 0) {
        throw new Error('No source IDs associated with this job');
      }

      const placeholders = sourceIds.map((_, i) => `@sid${i}`).join(', ');
      const params: Record<string, string> = { userId };
      sourceIds.forEach((id, i) => { params[`sid${i}`] = id; });

      const sources = await queryDb<SourceRow>(
        `SELECT id, title, content, documentType FROM Sources
         WHERE userId = @userId AND id IN (${placeholders}) AND content IS NOT NULL`,
        params
      );

      if (sources.length === 0) {
        throw new Error('No readable source content found');
      }

      sourceText = sources
        .map(s => `## ${s.title}\n\n${s.content}`)
        .join('\n\n---\n\n');

      // Capture document types and user education level for prompt customisation
      checkpoint.documentTypes = sources
        .map(s => s.documentType)
        .filter((t): t is string => !!t);

      const userRow = await queryOneDb<{ educationLevel: string | null }>(
        'SELECT educationLevel FROM Users WHERE id = @userId',
        { userId }
      );
      checkpoint.educationLevel = userRow?.educationLevel ?? null;

    } catch (error) {
      Logger.error(context, `[${jobId}] ingest failed`, error);
      await markFailed(jobId, 'ingest', error);
      throw error;
    }

    checkpoint.ingest = sourceText;
    await saveCheckpoint(jobId, 'ingest', checkpoint);
    Logger.info(context, `[${jobId}] ingest complete (${sourceText.length} chars)`);
  } else {
    Logger.info(context, `[${jobId}] ingest: resuming from checkpoint`);
  }

  // ── Stage 2: DRAFT ────────────────────────────────────────────────────────
  //
  // Call Azure OpenAI (GPT-4o) to generate a two-host podcast script from the
  // ingested source text. The existing generatePodcastScript() generates single-
  // voice content, so we use generatePodcastScript with a custom type and post-
  // process, OR call the OpenAI client directly for the two-host format.
  // We call it directly here to control the output format precisely.

  if (!checkpoint.draft) {
    Logger.info(context, `[${jobId}] Stage: draft`);

    let draft: string;
    try {
      // generatePodcastScript produces a generic script. For two-host format,
      // we call it with type 'topic' and then massage the output. A cleaner
      // approach would be a dedicated two-host generator, but reusing the
      // existing function avoids touching shared AI code.
      //
      // The system prompt below overrides the default to produce [Host]/[Guest]
      // formatted output. We call OpenAI directly rather than through the
      // wrapper so we can control the prompt precisely.
      const { OpenAIClient, AzureKeyCredential } = await import('@azure/openai');
      const endpoint = envConfig.get('openaiEndpoint');
      const key = envConfig.get('openaiKey');
      const deployment = envConfig.getOptional('openaiDeployment') ?? 'gpt-4';

      const client = new OpenAIClient(endpoint, new AzureKeyCredential(key));

      const systemPrompt = buildPodcastSystemPrompt(
        checkpoint.educationLevel ?? null,
        (checkpoint.documentTypes ?? []) as DocumentType[]
      );

      const response = await client.getChatCompletions(deployment, [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `Write a two-host educational podcast based on this material:\n\n${checkpoint.ingest!.slice(0, 80000)}`,
        },
      ]);

      draft = response.choices[0]?.message?.content ?? '';
      if (!draft) throw new Error('Azure OpenAI returned empty script');

    } catch (error) {
      Logger.error(context, `[${jobId}] draft failed`, error);
      await markFailed(jobId, 'draft', error);
      throw error;
    }

    checkpoint.draft = draft;
    await saveCheckpoint(jobId, 'draft', checkpoint);
    Logger.info(context, `[${jobId}] draft complete (${draft.length} chars)`);
  } else {
    Logger.info(context, `[${jobId}] draft: resuming from checkpoint`);
  }

  // ── Stage 3: FACTCHECK ────────────────────────────────────────────────────
  //
  // Send the draft script + original source text to Claude. Claude corrects
  // factual inaccuracies while preserving the [Host]/[Guest] format.

  if (!checkpoint.factcheck) {
    Logger.info(context, `[${jobId}] Stage: factcheck`);

    let factchecked: string;
    if (!envConfig.getOptional('anthropicKey')) {
      Logger.info(context, `[${jobId}] factcheck: ANTHROPIC_API_KEY not configured — skipping, copying draft unchanged`);
      factchecked = checkpoint.draft!;
    } else {
      try {
        factchecked = await factcheckPodcastScript(checkpoint.draft!, checkpoint.ingest!);
        if (!factchecked) throw new Error('Claude returned empty response');
      } catch (error) {
        Logger.error(context, `[${jobId}] factcheck failed`, error);
        await markFailed(jobId, 'factcheck', error);
        throw error;
      }
    }

    checkpoint.factcheck = factchecked;
    await saveCheckpoint(jobId, 'factcheck', checkpoint);
    Logger.info(context, `[${jobId}] factcheck complete`);
  } else {
    Logger.info(context, `[${jobId}] factcheck: resuming from checkpoint`);
  }

  // ── Stage 4: SYNTHESIZE ───────────────────────────────────────────────────
  //
  // Synthesize the fact-checked script to audio using Azure TTS.
  // The synthesizeMultiHostToAudio function uses direct key auth (no token fetch)
  // and builds a single composite SSML document, making one API call.
  // Upload result to the 'podcasts' Blob container and mark the job complete.

  Logger.info(context, `[${jobId}] Stage: synthesize`);

  let audioUrl: string;
  try {
    await executeDb(
      `UPDATE Podcasts SET stage = 'synthesize', updatedAt = @updatedAt WHERE id = @jobId`,
      { jobId, updatedAt: new Date().toISOString() }
    );

    const audioBuffer = await synthesizeMultiHostToAudio({
      script: checkpoint.factcheck!,
      hostVoice,
      guestVoice,
    });

    // Idempotent blob name: same jobId always produces the same path.
    // BlobClient.upload with overwrite:true is safe if retried.
    const blobName = `${userId}/${jobId}.mp3`;
    audioUrl = await uploadToContainer('podcasts', blobName, audioBuffer, 'audio/mpeg');

  } catch (error) {
    Logger.error(context, `[${jobId}] synthesize failed`, error);
    await markFailed(jobId, 'synthesize', error);
    throw error;
  }

  // ── Finalise ───────────────────────────────────────────────────────────────

  try {
    await markComplete(jobId, audioUrl);
  } catch (error) {
    // DB write failure after audio is already uploaded — log and re-throw so
    // Azure retries. On retry the blob already exists (idempotent) and this
    // UPDATE will succeed.
    Logger.error(context, `[${jobId}] failed to persist completion`, error);
    throw error;
  }

  const duration = Math.round((Date.now() - startTime) / 1000);
  Logger.info(context, `[${jobId}] processPodcastQueue complete in ${duration}s — audioUrl: ${audioUrl}`);
}

// ── Register trigger ──────────────────────────────────────────────────────────

app.storageQueue('processPodcastQueue', {
  queueName: 'process-podcasts',
  connection: 'AzureWebJobsStorage',
  handler: processPodcastQueueHandler,
});
