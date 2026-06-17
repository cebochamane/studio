"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const speech_1 = require("@shared/speech");
const ai_1 = require("@shared/ai");
const db_1 = require("@shared/db");
const errors_1 = require("@shared/errors");
const search_1 = require("@shared/search");
/**
 * processLectureQueue - Queue Trigger Function
 * Process lectures: transcribe audio and generate study materials
 */
async function processLectureQueueHandler(queueItem, context) {
    const startTime = Date.now();
    errors_1.Logger.info(context, 'processLectureQueue - Started', queueItem);
    try {
        // Parse queue message
        let message;
        if (typeof queueItem === 'string') {
            // Queue message comes as base64 encoded JSON
            const decoded = Buffer.from(queueItem, 'base64').toString('utf-8');
            message = JSON.parse(decoded);
        }
        else {
            message = queueItem;
        }
        const { lectureId, blobUrl } = message;
        if (!lectureId || !blobUrl) {
            throw new Error('Invalid queue message: missing lectureId or blobUrl');
        }
        errors_1.Logger.info(context, `Processing lecture: ${lectureId}`);
        await (0, db_1.executeDb)(`UPDATE Lectures
       SET processingStatus = 'processing', processingError = NULL, updatedAt = @updatedAt
       WHERE id = @lectureId`, { lectureId, updatedAt: new Date().toISOString() });
        // Transcribe audio
        errors_1.Logger.info(context, 'Starting transcription...');
        const transcript = await (0, speech_1.transcribeAudio)(blobUrl);
        errors_1.Logger.info(context, `Transcription completed. Length: ${transcript.length} characters`);
        // Generate study materials
        errors_1.Logger.info(context, 'Generating study materials...');
        const materials = await (0, ai_1.generateStudyMaterials)(transcript);
        errors_1.Logger.info(context, 'Study materials generated');
        // Update database with parameterized query (prevents SQL injection)
        const query = `
      UPDATE Lectures
      SET 
        transcript = @transcript,
        summary = @summary,
        keyConcepts = @keyConcepts,
        flashcards = @flashcards,
        processingStatus = 'completed',
        processingError = NULL,
        processedAt = @processedAt,
        updatedAt = @updatedAt
      WHERE id = @lectureId
    `;
        const now = new Date().toISOString();
        await (0, db_1.executeDb)(query, {
            lectureId,
            transcript,
            summary: materials.summary,
            keyConcepts: JSON.stringify(materials.keyConcepts),
            flashcards: JSON.stringify(materials.flashcards),
            processedAt: now,
            updatedAt: now
        });
        errors_1.Logger.info(context, `Lecture updated in database: ${lectureId}`);
        // Fetch lecture metadata for indexing
        const lectureMeta = await (0, db_1.queryOneDb)('SELECT title, userId FROM Lectures WHERE id = @lectureId', { lectureId });
        if (lectureMeta) {
            try {
                const indexed = await (0, search_1.indexLectureTranscript)({
                    lectureId: String(lectureId),
                    userId: String(lectureMeta.userId),
                    title: lectureMeta.title,
                    transcript,
                    sourceType: 'lecture'
                });
                errors_1.Logger.info(context, `Indexed ${indexed} lecture chunks for ${lectureId}`);
            }
            catch (indexError) {
                errors_1.Logger.warn(context, `Lecture indexing failed for ${lectureId}`, indexError);
            }
        }
        else {
            errors_1.Logger.warn(context, `Lecture metadata not found for indexing: ${lectureId}`);
        }
        const duration = Date.now() - startTime;
        errors_1.Logger.info(context, `processLectureQueue completed in ${duration}ms`);
    }
    catch (error) {
        errors_1.Logger.error(context, 'processLectureQueue failed', error);
        try {
            const message = queueItem;
            if (message?.lectureId) {
                await (0, db_1.executeDb)(`UPDATE Lectures
           SET processingStatus = 'failed', processingError = @processingError, updatedAt = @updatedAt
           WHERE id = @lectureId`, {
                    lectureId: message.lectureId,
                    processingError: error instanceof Error ? error.message : String(error),
                    updatedAt: new Date().toISOString()
                });
            }
        }
        catch {
            // Best-effort failure status update
        }
        throw error; // Re-throw to allow Azure to handle queue poison messages
    }
}
functions_1.app.storageQueue('processLectureQueue', {
    queueName: 'process-lectures',
    connection: 'AzureWebJobsStorage',
    handler: processLectureQueueHandler
});
//# sourceMappingURL=index.js.map