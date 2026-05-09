"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.estimateSynthesisTime = exports.synthesizeToAudio = void 0;
const env_1 = require("./env");
async function getSynthesisToken() {
    const key = env_1.envConfig.getOptional('speechKey');
    const region = env_1.envConfig.getOptional('speechRegion') || 'eastus';
    if (!key) {
        throw new Error('Speech synthesis not configured (missing speechKey)');
    }
    const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
            'Ocp-Apim-Subscription-Key': key
        }
    });
    if (!response.ok) {
        throw new Error(`Failed to get synthesis token: ${response.statusText}`);
    }
    return await response.text();
}
async function synthesizeToAudio(params) {
    const voiceName = params.voiceName || 'en-US-AriaNeural';
    const rate = params.rate ?? 1.0;
    const region = env_1.envConfig.getOptional('speechRegion') || 'eastus';
    const token = await getSynthesisToken();
    const ssml = `<speak version='1.0' xml:lang='en-US'>
    <voice name='${voiceName}'>
      <prosody rate='${rate}'>
        ${escapeXml(params.text)}
      </prosody>
    </voice>
  </speak>`;
    const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-16khz-32kbitrate-mono-mp3'
        },
        body: ssml
    });
    if (!response.ok) {
        throw new Error(`Speech synthesis failed: ${response.statusText}`);
    }
    const audioBuffer = Buffer.from(await response.arrayBuffer());
    return {
        audioBuffer,
        audioFormat: 'audio/mpeg'
    };
}
exports.synthesizeToAudio = synthesizeToAudio;
function escapeXml(text) {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');
}
async function estimateSynthesisTime(scriptText) {
    // Rough estimate: ~100 words per minute = 0.6 words per second
    const wordCount = scriptText.trim().split(/\s+/).length;
    const secondsPerWord = 1 / 0.6;
    return Math.ceil(wordCount * secondsPerWord);
}
exports.estimateSynthesisTime = estimateSynthesisTime;
//# sourceMappingURL=tts.js.map