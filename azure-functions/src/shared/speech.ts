/**
 * Azure Speech-to-Text utilities
 */

import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import { envConfig } from './env';
import { downloadFile } from './blob';

export async function transcribeAudio(blobUrl: string): Promise<string> {
  const speechKey = envConfig.get('speechKey');
  const speechRegion = envConfig.get('speechRegion') || 'eastus';

  if (!speechKey) {
    throw new Error('AZURE_SPEECH_KEY not configured');
  }

  // Download audio file from blob
  const audioBuffer = await downloadFile(blobUrl);

  const speechConfig = sdk.SpeechConfig.fromSubscription(speechKey, speechRegion);
  const audioConfig = sdk.AudioConfig.fromWavFileInput(audioBuffer);

  const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

  return new Promise((resolve, reject) => {
    recognizer.recognizeOnceAsync(
      (result: sdk.SpeechRecognitionResult) => {
        if (result.reason === sdk.ResultReason.RecognizedSpeech) {
          resolve(result.text);
        } else if (result.reason === sdk.ResultReason.NoMatch) {
          reject(new Error('Speech not recognized'));
        } else {
          reject(new Error(`Recognition error: ${result.errorDetails}`));
        }
      },
      (error: string) => {
        reject(new Error(`Transcription error: ${error}`));
      }
    );
  });
}
