'use server';
/**
 * @fileOverview Converts notes into audio using AI.
 *
 * - generateAudioFromNotes - A function that handles the conversion of notes to audio.
 * - GenerateAudioFromNotesInput - The input type for the generateAudioFromNotes function.
 * - GenerateAudioFromNotesOutput - The return type for the generateAudioFromNotes function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';
import wav from 'wav';

const GenerateAudioFromNotesInputSchema = z.object({
  notes: z.string().describe('The notes to convert to audio. Max 10k characters.'),
});
export type GenerateAudioFromNotesInput = z.infer<typeof GenerateAudioFromNotesInputSchema>;

const GenerateAudioFromNotesOutputSchema = z.object({
  audioDataUri: z.string().describe('The audio data URI in WAV format.'),
});
export type GenerateAudioFromNotesOutput = z.infer<typeof GenerateAudioFromNotesOutputSchema>;

export async function generateAudioFromNotes(input: GenerateAudioFromNotesInput): Promise<GenerateAudioFromNotesOutput> {
  return generateAudioFromNotesFlow(input);
}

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

const generateAudioFromNotesFlow = ai.defineFlow(
  {
    name: 'generateAudioFromNotesFlow',
    inputSchema: GenerateAudioFromNotesInputSchema,
    outputSchema: GenerateAudioFromNotesOutputSchema,
  },
  async input => {
    const { media } = await ai.generate({
      model: 'googleai/gemini-2.5-flash-preview-tts',
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Algenib' },
          },
        },
      },
      prompt: input.notes,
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
