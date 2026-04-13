import { app, InvocationContext } from '@azure/functions';
import { transcribeFromBlob } from '../shared/speech';
import { generateStudyMaterials } from '../shared/ai';
import { executeDb, queryOneDb } from '../shared/db';
import { Logger, handleError } from '../shared/errors';
import { Lecture, QueueMessage } from '../shared/types';

/**
 * processLectureQueue - Queue trigger function
 * Process queued lecture: transcribe audio, generate AI content, update database
 */
async function processLectureQueueHandler(
  queueItem: QueueMessage,
  context: InvocationContext
): Promise<void> {
  const startTime = Date.now();
  const { lectureId, blobUrl, userId, title, course } = queueItem;

  Logger.info(context, 'processLectureQueue - Processing started', {
    lectureId,
    title,
    course
  });

  try {
    // Step 1: Transcribe audio
    Logger.info(context, 'Step 1: Starting transcription', { lectureId });
    const transcriptionResult = await transcribeFromBlob(blobUrl, 'wav');
    const { transcript } = transcriptionResult;

    if (!transcript || transcript.trim() === '') {
      throw new Error('Transcription resulted in empty content');
    }

    Logger.info(context, 'Step 1: Transcription completed', {
      lectureId,
      transcriptLength: transcript.length
    });

    // Step 2: Generate AI content (summary, concepts, flashcards)
    Logger.info(context, 'Step 2: Starting AI processing', { lectureId });
    const studyMaterials = await generateStudyMaterials(
      transcript,
      title || 'Untitled Lecture',
      course || 'General'
    );

    Logger.info(context, 'Step 2: AI processing completed', {
      lectureId,
      conceptsCount: studyMaterials.keyConcepts.length,
      flashcardsCount: studyMaterials.flashcards.length
    });

    // Step 3: Update database with results
    Logger.info(context, 'Step 3: Updating database', { lectureId });
    const updateQuery = `
      UPDATE Lectures
      SET 
        transcript = @transcript,
        summary = @summary,
        keyConcepts = @keyConcepts,
        flashcards = @flashcards,
        updatedAt = GETDATE()
      WHERE id = @id
    `;

    await executeDb(updateQuery, {
      id: lectureId,
      transcript,
      summary: studyMaterials.summary,
      keyConcepts: JSON.stringify(studyMaterials.keyConcepts),
      flashcards: JSON.stringify(studyMaterials.flashcards)
    });

    const duration = Date.now() - startTime;
    Logger.info(context, 'processLectureQueue - Processing completed successfully', {
      lectureId,
      duration
    });
  } catch (error) {
    const errorData = handleError(error);
    Logger.error(context, 'processLectureQueue - Processing failed', error);

    try {
      // Mark lecture as failed with error details
      const updateErrorQuery = `
        UPDATE Lectures
        SET 
          summary = @errorMessage,
          updatedAt = GETDATE()
        WHERE id = @id
      `;

      await executeDb(updateErrorQuery, {
        id: lectureId,
        errorMessage: `ERROR: ${errorData.error}`
      });

      Logger.info(context, 'Updated lecture with error status', { lectureId });
    } catch (dbError) {
      Logger.error(context, 'Failed to update lecture with error', dbError);
    }

    throw error;
  }
}

app.storageQueueTrigger('processLectureQueue', {
  queueName: 'process-lectures',
  connection: 'AzureWebJobsStorage',
  handler: processLectureQueueHandler
});
