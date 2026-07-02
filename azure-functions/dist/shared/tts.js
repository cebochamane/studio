"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.estimateSynthesisTime = exports.synthesizeMultiHostToAudio = exports.synthesizeToAudio = void 0;
const env_1 = require("./env");
async function synthesizeToAudio(params) {
    const key = env_1.envConfig.getOptional('speechKey');
    const region = env_1.envConfig.getOptional('speechRegion') || 'eastus';
    if (!key)
        throw new Error('Speech synthesis not configured (missing speechKey)');
    const voiceName = params.voiceName || 'en-US-AriaNeural';
    const rate = params.rate ?? 1.0;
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
            'Ocp-Apim-Subscription-Key': key,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-16khz-32kbitrate-mono-mp3',
        },
        body: ssml,
    });
    if (!response.ok) {
        throw new Error(`Speech synthesis failed: ${response.status} ${response.statusText}`);
    }
    const audioBuffer = Buffer.from(await response.arrayBuffer());
    return { audioBuffer, audioFormat: 'audio/mpeg' };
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
function parseHostGuestScript(script) {
    const segments = [];
    for (const rawLine of script.split('\n')) {
        const line = rawLine.trim();
        if (!line)
            continue;
        if (line.startsWith('[Host]:')) {
            segments.push({ speaker: 'host', text: line.slice(7).trim() });
        }
        else if (line.startsWith('[Guest]:')) {
            segments.push({ speaker: 'guest', text: line.slice(8).trim() });
        }
        else if (segments.length > 0) {
            // Continuation line — append to last speaker's segment
            segments[segments.length - 1].text += ' ' + line;
        }
    }
    return segments;
}
function buildCompositeSSML(segments, hostVoice, guestVoice) {
    const parts = segments
        .filter(s => s.text.trim())
        .map(s => {
        const voice = s.speaker === 'host' ? hostVoice : guestVoice;
        return `<voice name="${voice}"><prosody rate="1.0">${escapeXml(s.text)}</prosody></voice>`;
    })
        .join('\n    ');
    return `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='en-US'>
    ${parts}
  </speak>`;
}
async function synthesizeMultiHostToAudio(params) {
    const key = env_1.envConfig.getOptional('speechKey');
    const region = env_1.envConfig.getOptional('speechRegion') || 'eastus';
    if (!key)
        throw new Error('AZURE_SPEECH_KEY not configured');
    const hostVoice = params.hostVoice ?? 'en-US-AriaNeural';
    const guestVoice = params.guestVoice ?? 'en-US-DavisNeural';
    let segments = parseHostGuestScript(params.script);
    if (segments.length === 0) {
        // Script has no speaker markers — synthesize as a single host monologue
        segments = [{ speaker: 'host', text: params.script }];
    }
    const ssml = buildCompositeSSML(segments, hostVoice, guestVoice);
    const response = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
        method: 'POST',
        headers: {
            'Ocp-Apim-Subscription-Key': key,
            'Content-Type': 'application/ssml+xml',
            'X-Microsoft-OutputFormat': 'audio-16khz-32kbitrate-mono-mp3',
        },
        body: ssml,
    });
    if (!response.ok) {
        throw new Error(`Azure TTS failed: ${response.status} ${response.statusText}`);
    }
    return Buffer.from(await response.arrayBuffer());
}
exports.synthesizeMultiHostToAudio = synthesizeMultiHostToAudio;
async function estimateSynthesisTime(scriptText) {
    // Rough estimate: ~100 words per minute = 0.6 words per second
    const wordCount = scriptText.trim().split(/\s+/).length;
    const secondsPerWord = 1 / 0.6;
    return Math.ceil(wordCount * secondsPerWord);
}
exports.estimateSynthesisTime = estimateSynthesisTime;
//# sourceMappingURL=tts.js.map