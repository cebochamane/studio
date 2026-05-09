import { envConfig } from './env';

interface SynthesisRequest {
  text: string;
  voiceName?: string;
  rate?: number;
}

interface SynthesisResult {
  audioBuffer: Buffer;
  audioFormat: string;
}

async function getSynthesisToken(): Promise<string> {
  const key = envConfig.getOptional('speechKey');
  const region = envConfig.getOptional('speechRegion') || 'eastus';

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

export async function synthesizeToAudio(params: SynthesisRequest): Promise<SynthesisResult> {
  const voiceName = params.voiceName || 'en-US-AriaNeural';
  const rate = params.rate ?? 1.0;
  const region = envConfig.getOptional('speechRegion') || 'eastus';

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

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export async function estimateSynthesisTime(scriptText: string): Promise<number> {
  // Rough estimate: ~100 words per minute = 0.6 words per second
  const wordCount = scriptText.trim().split(/\s+/).length;
  const secondsPerWord = 1 / 0.6;
  return Math.ceil(wordCount * secondsPerWord);
}
