"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const functions_1 = require("@azure/functions");
const uuid_1 = require("uuid");
const auth_1 = require("@shared/auth");
const errors_1 = require("@shared/errors");
const db_1 = require("@shared/db");
const tts_1 = require("@shared/tts");
const storage_blob_1 = require("@azure/storage-blob");
const env_1 = require("@shared/env");
async function uploadAudioToBlob(userId, podcastId, audioBuffer) {
    const connectionString = env_1.envConfig.getOptional('storageConnectionString');
    if (!connectionString) {
        throw new errors_1.ValidationError('Blob storage not configured');
    }
    const blobClient = storage_blob_1.BlobServiceClient.fromConnectionString(connectionString);
    const containerClient = blobClient.getContainerClient('podcasts');
    try {
        await containerClient.create({ access: 'blob' });
    }
    catch {
        // Container likely exists
    }
    const blobName = `${userId}/${podcastId}.mp3`;
    const blockBlobClient = containerClient.getBlockBlobClient(blobName);
    await blockBlobClient.upload(audioBuffer, audioBuffer.length, {
        blobHTTPHeaders: { blobContentType: 'audio/mpeg' }
    });
    return blockBlobClient.url;
}
async function podcastGenerateHandler(request, context) {
    errors_1.Logger.info(context, 'podcastGenerate - started');
    try {
        const auth = (0, auth_1.authenticateRequest)(request);
        const userId = auth.userId;
        const body = (await request.json());
        if (!body.script?.trim())
            throw new errors_1.ValidationError('Script is required');
        if (!body.title?.trim())
            throw new errors_1.ValidationError('Title is required');
        const podcastId = (0, uuid_1.v4)();
        const voiceName = body.voiceName || 'en-US-AriaNeural';
        const estimatedDuration = await (0, tts_1.estimateSynthesisTime)(body.script);
        errors_1.Logger.info(context, `Generating audio for podcast ${podcastId} (est. ${estimatedDuration}s)`);
        let audioUrl;
        try {
            const result = await (0, tts_1.synthesizeToAudio)({
                text: body.script,
                voiceName,
                rate: 1.0
            });
            audioUrl = await uploadAudioToBlob(userId, podcastId, result.audioBuffer);
            errors_1.Logger.info(context, `Audio uploaded to blob: ${audioUrl}`);
        }
        catch (err) {
            errors_1.Logger.warn(context, `TTS synthesis failed, saving podcast without audio: ${err instanceof Error ? err.message : 'unknown'}`);
            // Continue without audio; user can retry
        }
        const now = new Date().toISOString();
        await (0, db_1.executeDb)(`INSERT INTO Podcasts (id, userId, lectureId, title, script, audioUrl, voiceName, estimatedDuration, createdAt, updatedAt)
       VALUES (@id, @userId, @lectureId, @title, @script, @audioUrl, @voiceName, @estimatedDuration, @createdAt, @updatedAt)`, {
            id: podcastId,
            userId,
            lectureId: body.lectureId || null,
            title: body.title.trim(),
            script: body.script.trim(),
            audioUrl: audioUrl || null,
            voiceName,
            estimatedDuration,
            createdAt: now,
            updatedAt: now
        });
        const podcast = await (0, db_1.queryOneDb)('SELECT id, userId, lectureId, title, script, audioUrl, voiceName, estimatedDuration, createdAt FROM Podcasts WHERE id = @id', { id: podcastId });
        if (!podcast)
            throw new errors_1.ValidationError('Failed to save podcast');
        return { status: 200, jsonBody: { success: true, data: podcast } };
    }
    catch (error) {
        errors_1.Logger.error(context, 'podcastGenerate failed', error);
        const { statusCode, body } = (0, errors_1.handleError)(error);
        return { status: statusCode, jsonBody: body };
    }
}
functions_1.app.http('podcastGenerate', {
    methods: ['POST'],
    authLevel: 'anonymous',
    handler: podcastGenerateHandler,
    route: 'podcasts/generate'
});
//# sourceMappingURL=index.js.map