'use server';
/**
 * @fileOverview Converts notes into a conversational podcast using AI.
 *
 * - generatePodcastFromNotes - A function that handles the conversion of notes to a podcast.
 * - GeneratePodcastFromNotesInput - The input type for the generatePodcastFromNotes function.
 * - GeneratePodcastFromNotesOutput - The return type for the generatePodcastFromNotes function.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import wav from 'wav';

const GeneratePodcastFromNotesInputSchema = z.object({
  notes: z.string().describe('The notes to convert to a podcast. Max 10k characters.'),
});
export type GeneratePodcastFromNotesInput = z.infer<typeof GeneratePodcastFromNotesInputSchema>;

const GeneratePodcastFromNotesOutputSchema = z.object({
  audioDataUri: z.string().describe('The podcast audio data URI in WAV format.'),
});
export type GeneratePodcastFromNotesOutput = z.infer<typeof GeneratePodcastFromNotesOutputSchema>;

export async function generatePodcastFromNotes(input: GeneratePodcastFromNotesInput): Promise<GeneratePodcastFromNotesOutput> {
  return generatePodcastFromNotesFlow(input);
}

const podcastScriptPrompt = ai.definePrompt({
    name: 'podcastScriptPrompt',
    input: { schema: GeneratePodcastFromNotesInputSchema },
    prompt: `You are a scriptwriter for a short educational podcast. Your task is to convert the following notes into a conversational script for two speakers: "Speaker1" (the host) and "Speaker2" (the expert).

The script should be engaging and easy to follow. The host should ask questions and guide the conversation, while the expert provides the detailed information from the notes.

Make sure the final output is ONLY the script, with each line prefixed by "Speaker1: " or "Speaker2: ". Do not add any other text, titles, or introductions.

Notes:
{{{notes}}}
`,
});

async function toWav(
  pcmData: Buffer,
  channels = 1,
  rate = 24000,
  sampleWidth = 2
): Promise<string> {
  return new Promise((resolve, reject) => {
    const writer = new wav.Writer({
      channels,
      sampleRate: rate,
      bitDepth: sampleWidth * 8,
    });

    let bufs = [] as any[];
    writer.on('error', reject);
    writer.on('data', function (d) {
      bufs.push(d);
    });
    writer.on('end', function () {
      resolve(Buffer.concat(bufs).toString('base64'));
    });

    writer.write(pcmData);
    writer.end();
  });
}

const generatePodcastFromNotesFlow = ai.defineFlow(
  {
    name: 'generatePodcastFromNotesFlow',
    inputSchema: GeneratePodcastFromNotesInputSchema,
    outputSchema: GeneratePodcastFromNotesOutputSchema,
  },
  async input => {
    // 1. Generate the script from the notes
    const scriptResponse = await podcastScriptPrompt(input);
    const script = await scriptResponse.text();
    
    // 2. Generate the audio from the script
    const { media } = await ai.generate({
      model: 'googleai/gemini-2.5-flash-preview-tts',
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          multiSpeakerVoiceConfig: {
            speakerVoiceConfigs: [
              {
                speaker: 'Speaker1',
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Algenib' },
                },
              },
              {
                speaker: 'Speaker2',
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: 'Achernar' },
                },
              },
            ],
          },
        },
      },
      prompt: script,
    });

    if (!media) {
      throw new Error('No media returned from TTS model.');
    }

    const audioBuffer = Buffer.from(
      media.url.substring(media.url.indexOf(',') + 1),
      'base64'
    );

    const wavDataUri = 'data:audio/wav;base64,' + (await toWav(audioBuffer));

    return {
      audioDataUri: wavDataUri,
    };
  }
);
