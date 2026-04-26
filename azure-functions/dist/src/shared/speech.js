"use strict";
/**
 * Azure Speech-to-Text utilities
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
async function transcribeAudio(blobUrl) {
    const speechKey = env_1.envConfig.get('speechKey');
    const speechRegion = env_1.envConfig.get('speechRegion') || 'eastus';
    if (!speechKey) {
        throw new Error('AZURE_SPEECH_KEY not configured');
    }
    // Download audio file from blob
    const audioBuffer = await (0, blob_1.downloadFile)(blobUrl);
    const speechConfig = sdk.SpeechConfig.fromSubscription(speechKey, speechRegion);
    const audioConfig = sdk.AudioConfig.fromWavFileInput(audioBuffer);
    const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig);
    return new Promise((resolve, reject) => {
        recognizer.recognizeOnceAsync((result) => {
            if (result.reason === sdk.ResultReason.RecognizedSpeech) {
                resolve(result.text);
            }
            else if (result.reason === sdk.ResultReason.NoMatch) {
                reject(new Error('Speech not recognized'));
            }
            else {
                reject(new Error(`Recognition error: ${result.errorDetails}`));
            }
        }, (error) => {
            reject(new Error(`Transcription error: ${error}`));
        });
    });
}
exports.transcribeAudio = transcribeAudio;
//# sourceMappingURL=speech.js.map