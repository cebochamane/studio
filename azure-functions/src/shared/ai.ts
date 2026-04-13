/**
 * AI Processing Service
 * Generate summaries, key concepts, and flashcards using Azure OpenAI
 */

import { OpenAIClient, AzureKeyCredential } from '@azure/openai';
import { envConfig } from './env';
import { Logger, AIProcessingError } from './errors';
import { StudyMaterials, Flashcard } from './types';

class AIService {
  private client: OpenAIClient | null = null;

  private getClient(): OpenAIClient {
    if (!this.client) {
      this.client = new OpenAIClient(
        envConfig.get('AZURE_OPENAI_ENDPOINT'),
        new AzureKeyCredential(envConfig.get('AZURE_OPENAI_API_KEY'))
      );
    }
    return this.client;
  }

  async generateSummary(transcript: string, title: string, course: string): Promise<string> {
    try {
      const client = this.getClient();
      const deploymentName = envConfig.get('AZURE_OPENAI_DEPLOYMENT_NAME');

      const message = await client.getChatCompletions(deploymentName, [
        {
          role: 'system',
          content: 'You are an expert educator. Create concise, clear study summaries.'
        },
        {
          role: 'user',
          content: `Generate a concise 2-3 paragraph summary of the following lecture transcript for the course "${course}" titled "${title}":\n\n${transcript}`
        }
      ]);

      const summary = message.choices[0]?.message?.content;
      if (!summary) {
        throw new AIProcessingError('No summary generated');
      }

      return summary;
    } catch (error) {
      if (error instanceof AIProcessingError) {
        throw error;
      }
      throw new AIProcessingError('Failed to generate summary', error);
    }
  }

  async generateKeyConcepts(transcript: string, title: string, course: string): Promise<string[]> {
    try {
      const client = this.getClient();
      const deploymentName = envConfig.get('AZURE_OPENAI_DEPLOYMENT_NAME');

      const message = await client.getChatCompletions(deploymentName, [
        {
          role: 'system',
          content: 'You are an expert educator. Extract the most important concepts from lecture content.'
        },
        {
          role: 'user',
          content: `Extract 5-10 key concepts from this lecture for "${course}" - "${title}":\n\n${transcript}\n\nReturn as a JSON array of strings, for example: ["concept1", "concept2"]`
        }
      ]);

      const responseText = message.choices[0]?.message?.content;
      if (!responseText) {
        throw new AIProcessingError('No concepts generated');
      }

      // Parse JSON array from response
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new AIProcessingError('Invalid concepts format');
      }

      const concepts: string[] = JSON.parse(jsonMatch[0]);
      return concepts;
    } catch (error) {
      if (error instanceof AIProcessingError) {
        throw error;
      }
      throw new AIProcessingError('Failed to generate key concepts', error);
    }
  }

  async generateFlashcards(transcript: string, title: string, course: string): Promise<Flashcard[]> {
    try {
      const client = this.getClient();
      const deploymentName = envConfig.get('AZURE_OPENAI_DEPLOYMENT_NAME');

      const message = await client.getChatCompletions(deploymentName, [
        {
          role: 'system',
          content: 'You are an expert educator creating study flashcards.'
        },
        {
          role: 'user',
          content: `Create 8-12 study flashcards from this lecture for "${course}" - "${title}":\n\n${transcript}\n\nReturn as a JSON array with format: [{"question": "Q?", "answer": "A."}, ...]`
        }
      ]);

      const responseText = message.choices[0]?.message?.content;
      if (!responseText) {
        throw new AIProcessingError('No flashcards generated');
      }

      // Parse JSON array from response
      const jsonMatch = responseText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new AIProcessingError('Invalid flashcards format');
      }

      const flashcards: Flashcard[] = JSON.parse(jsonMatch[0]);
      return flashcards;
    } catch (error) {
      if (error instanceof AIProcessingError) {
        throw error;
      }
      throw new AIProcessingError('Failed to generate flashcards', error);
    }
  }

  async generateStudyMaterials(
    transcript: string,
    title: string,
    course: string
  ): Promise<StudyMaterials> {
    try {
      Logger.info(null, 'Starting study materials generation', { title, course });

      // Generate all materials in parallel
      const [summary, keyConcepts, flashcards] = await Promise.all([
        this.generateSummary(transcript, title, course),
        this.generateKeyConcepts(transcript, title, course),
        this.generateFlashcards(transcript, title, course)
      ]);

      Logger.info(null, 'Study materials generated successfully', {
        title,
        concepts: keyConcepts.length,
        flashcards: flashcards.length
      });

      return {
        summary,
        keyConcepts,
        flashcards
      };
    } catch (error) {
      if (error instanceof AIProcessingError) {
        throw error;
      }
      throw new AIProcessingError('Failed to generate study materials', error);
    }
  }
}

export const aiService = new AIService();

export async function generateSummary(
  transcript: string,
  title: string,
  course: string
): Promise<string> {
  return aiService.generateSummary(transcript, title, course);
}

export async function generateKeyConcepts(
  transcript: string,
  title: string,
  course: string
): Promise<string[]> {
  return aiService.generateKeyConcepts(transcript, title, course);
}

export async function generateFlashcards(
  transcript: string,
  title: string,
  course: string
): Promise<Flashcard[]> {
  return aiService.generateFlashcards(transcript, title, course);
}

export async function generateStudyMaterials(
  transcript: string,
  title: string,
  course: string
): Promise<StudyMaterials> {
  return aiService.generateStudyMaterials(transcript, title, course);
}
