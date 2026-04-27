import { app, InvocationContext } from '@azure/functions';
import { receiveQueueMessage } from '@shared/queue';
import { transcribeAudio } from '@shared/speech';
import { generateStudyMaterials } from '@shared/ai';
import { queryOneDb, executeDb } from '@shared/db';
import { Logger } from '@shared/errors';
import { QueueMessage, Lecture } from '@shared/types';

/**
 * processLectureQueue - Queue Trigger Function
 * Process lectures: transcribe audio and generate study materials
 */
async function processLectureQueueHandler(
  queueItem: unknown,
  context: InvocationContext
): Promise<void> {
  const startTime = Date.now();
  Logger.info(context, 'processLectureQueue - Started', queueItem);

  try {
    // Parse queue message
    let message: QueueMessage;

    if (typeof queueItem === 'string') {
      // Queue message comes as base64 encoded JSON
      const decoded = Buffer.from(queueItem, 'base64').toString('utf-8');
      message = JSON.parse(decoded);
    } else {
      message = queueItem as QueueMessage;
    }

    const { lectureId, blobUrl } = message;

    if (!lectureId || !blobUrl) {
      throw new Error('Invalid queue message: missing lectureId or blobUrl');
    }

    Logger.info(context, `Processing lecture: ${lectureId}`);

    // Transcribe audio
    Logger.info(context, 'Starting transcription...');
    const transcript = await transcribeAudio(blobUrl);
    Logger.info(context, `Transcription completed. Length: ${transcript.length} characters`);

    // Generate study materials
    Logger.info(context, 'Generating study materials...');
    const materials = await generateStudyMaterials(transcript);
    Logger.info(context, 'Study materials generated');

    // Update database with parameterized query (prevents SQL injection)
    const query = `
      UPDATE Lectures
      SET 
        transcript = @transcript,
        summary = @summary,
        keyConcepts = @keyConcepts,
        flashcards = @flashcards,
        updatedAt = @updatedAt
      WHERE id = @lectureId
    `;

    const now = new Date().toISOString();
    await executeDb(query, {
      lectureId,
      transcript,
      summary: materials.summary,
      keyConcepts: JSON.stringify(materials.keyConcepts),
      flashcards: JSON.stringify(materials.flashcards),
      updatedAt: now
    });
    Logger.info(context, `Lecture updated in database: ${lectureId}`);

    const duration = Date.now() - startTime;
    Logger.info(context, `processLectureQueue completed in ${duration}ms`);
  } catch (error) {
    Logger.error(context, 'processLectureQueue failed', error);
    throw error; // Re-throw to allow Azure to handle queue poison messages
  }
}

app.storageQueue('processLectureQueue', {
  queueName: 'process-lectures',
  connection: 'AzureWebJobsStorage',
  handler: processLectureQueueHandler
});
