import { config } from 'dotenv';
config();

import '@/ai/flows/summarize-notes.ts';
import '@/ai/flows/generate-audio-from-notes.ts';
import '@/ai/flows/generate-flashcards.ts';
import '@/ai/flows/generate-podcast-from-notes.ts';
