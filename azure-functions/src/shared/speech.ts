/**
 * Azure Speech-to-Text Service
 * Transcribe audio files using Azure Cognitive Services
 */

import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import { envConfig } from './env';
import { Logger, TranscriptionError } from './errors';
import { downloadFile } from './blob';
import * as fs from 'fs';
import * as path from 'path';
import { TranscriptionResult } from './types';

class SpeechService {
  async transcribeFromBuffer(audioBuffer: Buffer, audioFormat: string = 'wav'): Promise<TranscriptionResult> {
    try {
      // Create temp file from buffer
      const tempDir = '/tmp';
      const audioPath = path.join(tempDir, `audio_${Date.now()}.${audioFormat}`);
      fs.writeFileSync(audioPath, audioBuffer);

      const result = await this.transcribeFromFile(audioPath);

      // Clean up temp file
      try {
        fs.unlinkSync(audioPath);
      } catch (e) {
        Logger.warn(null, 'Failed to delete temp file', e);
      }

      return result;
    } catch (error) {
      throw new TranscriptionError('Failed to transcribe audio buffer', error);
    }
  }

  async transcribeFromFile(filePath: string): Promise<TranscriptionResult> {
    return new Promise((resolve, reject) => {
      try {
        const speechConfig = sdk.SpeechConfig.fromSubscription(
          envConfig.get('AZURE_SPEECH_KEY'),
          envConfig.get('AZURE_SPEECH_REGION')
        );

        speechConfig.speechRecognitionLanguage = 'en-US';

        // Performance settings
        speechConfig.setProperty(
          sdk.PropertyId.Speech_SegmentationSilenceTimeoutMs,
          '500'
        );

        const audioConfig = sdk.AudioConfig.fromWavFileInput(filePath);
        const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

        let fullTranscript = '';
        let startTime: number;
        let endTime: number;

        recognizer.recognizing = (s, e) => {
          Logger.info(null, 'Transcribing...', { offset: e.offset });
        };

        recognizer.recognized = (s, e) => {
          if (e.result.reason === sdk.ResultReason.RecognizedSpeech) {
            fullTranscript += e.result.text + ' ';
            Logger.info(null, 'Recognized segment', { text: e.result.text });
          } else if (e.result.reason === sdk.ResultReason.NoMatch) {
            Logger.warn(null, 'Speech not recognized in this segment');
          }
        };

        recognizer.canceled = (s, e) => {
          Logger.error(null, 'Speech recognition cancelled', e.error);
          reject(new TranscriptionError(`Transcription cancelled: ${e.error}`));
        };

        recognizer.sessionStopped = (s, e) => {
          recognizer.close();

          if (fullTranscript.trim()) {
            resolve({
              transcript: fullTranscript.trim(),
              duration: Math.round((Date.now() - startTime) / 1000)
            });
          } else {
            reject(new TranscriptionError('No transcript was generated'));
          }
        };

        startTime = Date.now();
        recognizer.startContinuousRecognitionAsync();
      } catch (error) {
        reject(new TranscriptionError('Failed to initialize speech recognizer', error));
      }
    });
  }

  async transcribeFromBlobUrl(
    blobUrl: string,
    audioFormat: string = 'wav'
  ): Promise<TranscriptionResult> {
    try {
      // Extract blob name from URL
      const blobName = this.extractBlobNameFromUrl(blobUrl);
      
      // Download from blob storage
      Logger.info(null, 'Downloading audio from blob', { blobUrl });
      const audioBuffer = await downloadFile(blobName);

      // Transcribe
      Logger.info(null, 'Starting transcription', { blobName });
      return await this.transcribeFromBuffer(audioBuffer, audioFormat);
    } catch (error) {
      if (error instanceof TranscriptionError) {
        throw error;
      }
      throw new TranscriptionError('Failed to transcribe from blob URL', error);
    }
  }

  private extractBlobNameFromUrl(url: string): string {
    const containerName = envConfig.get('BLOB_CONTAINER_NAME');
    const match = url.match(new RegExp(`${containerName}/(.+?)($|\\?)`));
    return match ? match[1] : '';
  }
}

export const speechService = new SpeechService();

export async function transcribeAudio(
  audioBuffer: Buffer,
  audioFormat?: string
): Promise<TranscriptionResult> {
  return speechService.transcribeFromBuffer(audioBuffer, audioFormat);
}

export async function transcribeAudioFile(filePath: string): Promise<TranscriptionResult> {
  return speechService.transcribeFromFile(filePath);
}

export async function transcribeFromBlob(blobUrl: string, audioFormat?: string): Promise<TranscriptionResult> {
  return speechService.transcribeFromBlobUrl(blobUrl, audioFormat);
}
