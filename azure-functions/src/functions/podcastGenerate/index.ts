import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { v4 as uuidv4 } from 'uuid';
import { authenticateRequest } from '@shared/auth';
import { Logger, handleError, ValidationError } from '@shared/errors';
import { executeDb, queryOneDb } from '@shared/db';
import { synthesizeToAudio, estimateSynthesisTime } from '@shared/tts';
import { generatePodcastScript } from '@shared/ai';
import { BlobServiceClient } from '@azure/storage-blob';
import { envConfig } from '@shared/env';
import { CourseKnowledgeService } from '../../services/courseKnowledgeService';

interface PodcastGenerateRequest {
  script?: string;
  title: string;
  voiceName?: string;
  lectureId?: string;
  courseId?: string;
  podcastType?: 'topic' | 'revision' | 'weekly';
  topic?: string;
}

interface PodcastRecord {
  id: string;
  userId: string;
  lectureId?: string;
  courseId?: string;
  podcastType?: string;
  title: string;
  script: string;
  audioUrl?: string;
  voiceName: string;
  estimatedDuration: number;
  createdAt: string;
}

async function uploadAudioToBlob(userId: string, podcastId: string, audioBuffer: Buffer): Promise<string> {
  const connectionString = envConfig.getOptional('storageConnectionString');
  if (!connectionString) {
    throw new ValidationError('Blob storage not configured');
  }

  const blobClient = BlobServiceClient.fromConnectionString(connectionString);
  const containerClient = blobClient.getContainerClient('podcasts');

  try {
    await containerClient.create({ access: 'blob' });
  } catch {
    // Container likely exists
  }

  const blobName = `${userId}/${podcastId}.mp3`;
  const blockBlobClient = containerClient.getBlockBlobClient(blobName);

  await blockBlobClient.upload(audioBuffer, audioBuffer.length, {
    blobHTTPHeaders: { blobContentType: 'audio/mpeg' }
  });

  return blockBlobClient.url;
}

async function podcastGenerateHandler(
  request: HttpRequest,
  context: InvocationContext
): Promise<HttpResponseInit> {
  Logger.info(context, 'podcastGenerate - started');

  try {
    const auth = authenticateRequest(request);
    const userId = auth.userId;
    const body = (await request.json()) as PodcastGenerateRequest;

    if (!body.title?.trim()) throw new ValidationError('Title is required');

    // If courseId provided without script, auto-generate script from course knowledge
    let script = body.script?.trim() || '';
    if (!script && body.courseId) {
      Logger.info(context, `Generating podcast script from course ${body.courseId} (type: ${body.podcastType || 'revision'})`);

      // Ensure knowledge base is built
      const hasKB = await CourseKnowledgeService.hasKnowledgeBase(userId, body.courseId);
      if (!hasKB) {
        await CourseKnowledgeService.buildKnowledgeBase(userId, body.courseId);
      }

      const content = await CourseKnowledgeService.getKnowledgeForCourse(userId, body.courseId);
      if (!content || content.length < 100) {
        throw new ValidationError('Insufficient course content for podcast generation.');
      }

      script = await generatePodcastScript(
        content,
        body.podcastType || 'revision',
        body.topic
      );

      if (!script) {
        throw new ValidationError('Failed to generate podcast script. Try again.');
      }
    }

    if (!script) throw new ValidationError('Script is required (provide script text or courseId for auto-generation)');

    const podcastId = uuidv4();
    const voiceName = body.voiceName || 'en-US-AriaNeural';
    const estimatedDuration = await estimateSynthesisTime(script);

    Logger.info(context, `Generating audio for podcast ${podcastId} (est. ${estimatedDuration}s)`);

    let audioUrl: string | undefined;
    try {
      const result = await synthesizeToAudio({
        text: script,
        voiceName,
        rate: 1.0
      });

      audioUrl = await uploadAudioToBlob(userId, podcastId, result.audioBuffer);
      Logger.info(context, `Audio uploaded to blob: ${audioUrl}`);
    } catch (err) {
      Logger.warn(context, `TTS synthesis failed, saving podcast without audio: ${err instanceof Error ? err.message : 'unknown'}`);
      // Continue without audio; user can retry
    }

    const now = new Date().toISOString();
    await executeDb(
      `INSERT INTO Podcasts (id, userId, lectureId, courseId, podcastType, title, script, audioUrl, voiceName, estimatedDuration, createdAt, updatedAt)
       VALUES (@id, @userId, @lectureId, @courseId, @podcastType, @title, @script, @audioUrl, @voiceName, @estimatedDuration, @createdAt, @updatedAt)`,
      {
        id: podcastId,
        userId,
        lectureId: body.lectureId || null,
        courseId: body.courseId || null,
        podcastType: body.podcastType || null,
        title: body.title.trim(),
        script: script.trim(),
        audioUrl: audioUrl || null,
        voiceName,
        estimatedDuration,
        createdAt: now,
        updatedAt: now
      }
    );

    const podcast = await queryOneDb<PodcastRecord>(
      'SELECT id, userId, lectureId, courseId, podcastType, title, script, audioUrl, voiceName, estimatedDuration, createdAt FROM Podcasts WHERE id = @id',
      { id: podcastId }
    );

    if (!podcast) throw new ValidationError('Failed to save podcast');

    return { status: 200, jsonBody: { success: true, data: podcast } };
  } catch (error) {
    Logger.error(context, 'podcastGenerate failed', error);
    const { statusCode, body } = handleError(error);
    return { status: statusCode, jsonBody: body };
  }
}

app.http('podcastGenerate', {
  methods: ['POST'],
  authLevel: 'anonymous',
  handler: podcastGenerateHandler,
  route: 'podcasts/generate'
});
