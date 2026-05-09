"use strict";
/**
 * Azure Speech-to-Text utilities with timeout and retry support
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.transcribeAudio = void 0;
const sdk = __importStar(require("microsoft-cognitiveservices-speech-sdk"));
const env_1 = require("./env");
const blob_1 = require("./blob");
const errors_1 = require("./errors");
// Configure speech timeout in milliseconds
const SPEECH_TIMEOUT = 60000; // 60 seconds
async function transcribeAudio(blobUrl, context) {
    const speechKey = env_1.envConfig.get('speechKey');
    const speechRegion = env_1.envConfig.get('speechRegion') || 'eastus';
    if (!speechKey) {
        throw new Error('AZURE_SPEECH_KEY not configured');
    }
    try {
        // Download audio file from blob with timeout
        let audioBuffer;
        try {
            audioBuffer = await Promise.race([
                (0, blob_1.downloadFile)(blobUrl),
                new Promise((_, reject) => setTimeout(() => reject(new Error('Audio download timeout')), SPEECH_TIMEOUT))
            ]);
        }
        catch (downloadError) {
            if (context) {
                errors_1.Logger.error(context, 'Failed to download audio from blob', downloadError);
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
            recognizer.recognizeOnceAsync((result) => {
                clearTimeout(timeoutId);
                if (result.reason === sdk.ResultReason.RecognizedSpeech) {
                    if (context) {
                        errors_1.Logger.info(context, 'Speech recognized successfully', {
                            duration: result.duration,
                            textLength: result.text.length
                        });
                    }
                    resolve(result.text);
                }
                else if (result.reason === sdk.ResultReason.NoMatch) {
                    reject(new Error('No speech detected in audio'));
                }
                else if (result.reason === sdk.ResultReason.Canceled) {
                    const errorDetails = result.privResultDetail && result.privResultDetail.errorDetails
                        ? result.privResultDetail.errorDetails
                        : 'Unknown error';
                    reject(new Error(`Speech recognition canceled: ${errorDetails}`));
                }
                else {
                    reject(new Error(`Unexpected result reason: ${result.reason}`));
                }
                recognizer.close();
            }, (error) => {
                clearTimeout(timeoutId);
                recognizer.close();
                reject(new Error(`Transcription error: ${error}`));
            });
        });
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (context) {
            errors_1.Logger.error(context, `Transcription failed: ${errorMessage}`);
        }
        throw error;
    }
}
exports.transcribeAudio = transcribeAudio;
//# sourceMappingURL=speech.js.map