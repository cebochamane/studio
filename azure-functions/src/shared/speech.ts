/**
 * Azure Speech-to-Text utilities with timeout and retry support
 */

import * as sdk from 'microsoft-cognitiveservices-speech-sdk';
import { envConfig } from './env';
import { downloadFile } from './blob';
import { Logger } from './errors';
import { InvocationContext } from '@azure/functions';

// Configure speech timeout in milliseconds
const SPEECH_TIMEOUT = 60000; // 60 seconds

export async function transcribeAudio(
  blobUrl: string,
  context?: InvocationContext
): Promise<string> {
  const speechKey = envConfig.get('speechKey');
  const speechRegion = envConfig.get('speechRegion') || 'eastus';

  if (!speechKey) {
    throw new Error('AZURE_SPEECH_KEY not configured');
  }

  try {
    // Download audio file from blob with timeout
    let audioBuffer: Buffer;
    try {
      audioBuffer = await Promise.race([
        downloadFile(blobUrl),
        new Promise<Buffer>((_, reject) =>
          setTimeout(() => reject(new Error('Audio download timeout')), SPEECH_TIMEOUT)
        )
      ]);
    } catch (downloadError) {
      if (context) {
        Logger.error(context, 'Failed to download audio from blob', downloadError);
      }
      throw new Error(`Failed to download audio: ${downloadError instanceof Error ? downloadError.message : 'Unknown error'}`);
    }

    const speechConfig = sdk.SpeechConfig.fromSubscription(speechKey, speechRegion);
    
    // Configure output format and profanity filter
    speechConfig.outputFormat = sdk.OutputFormat.Detailed;
    
    // Set timeout for recognition
    speechConfig.setProperty(sdk.PropertyId.SpeechServiceConnection_InitialSilenceTimeoutMs, String(SPEECH_TIMEOUT));
    
    const audioConfig = sdk.AudioConfig.fromWavFileInput(audioBuffer);
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);

    return new Promise((resolve, reject) => {
      // Set a timeout to ensure we don't hang forever
      const timeoutId = setTimeout(() => {
        recognizer.close();
        reject(new Error('Speech recognition timeout'));
      }, SPEECH_TIMEOUT + 5000); // Give it a bit more time than the service timeout

      recognizer.recognizeOnceAsync(
        (result: sdk.SpeechRecognitionResult) => {
          clearTimeout(timeoutId);
          
          if (result.reason === sdk.ResultReason.RecognizedSpeech) {
            if (context) {
              Logger.info(context, 'Speech recognized successfully', {
                duration: result.duration,
                textLength: result.text.length
              });
            }
            resolve(result.text);
          } else if (result.reason === sdk.ResultReason.NoMatch) {
            reject(new Error('No speech detected in audio'));
          } else if (result.reason === sdk.ResultReason.Canceled) {
            const errorDetails = (result as any).privResultDetail && (result as any).privResultDetail.errorDetails 
              ? (result as any).privResultDetail.errorDetails 
              : 'Unknown error';
            reject(new Error(`Speech recognition canceled: ${errorDetails}`));
          } else {
            reject(new Error(`Unexpected result reason: ${result.reason}`));
          }
          
          recognizer.close();
        },
        (error: string) => {
          clearTimeout(timeoutId);
          recognizer.close();
          reject(new Error(`Transcription error: ${error}`));
        }
      );
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    if (context) {
      Logger.error(context, `Transcription failed: ${errorMessage}`);
    }
    throw error;
  }
}
