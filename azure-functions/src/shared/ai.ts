/**
 * AI utilities for generating study materials
 */

import { OpenAIClient, AzureKeyCredential } from '@azure/openai';
import { envConfig } from './env';
import { StudyMaterial } from './types';

let openaiClient: OpenAIClient | null = null;

function getOpenAIClient(): OpenAIClient {
  if (!openaiClient) {
    const endpoint = envConfig.get('openaiEndpoint');
    const key = envConfig.get('openaiKey');

    if (!endpoint || !key) {
      throw new Error('Azure OpenAI not configured');
    }

    openaiClient = new OpenAIClient(endpoint, new AzureKeyCredential(key));
  }

  return openaiClient;
}

export async function generateStudyMaterials(transcript: string): Promise<StudyMaterial> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  // Generate summary
  const summaryResponse = await client.getCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You are an expert study material generator. Create concise, clear summaries.'
    },
    {
      role: 'user' as const,
      content: `Create a clear, concise summary of this lecture transcript (max 500 words):\n\n${transcript}`
    }
  ] as any);

  const summary = (summaryResponse.choices[0] as any).message?.content || '';

  // Generate key concepts
  const conceptsResponse = await client.getCompletions(deployment, [
    {
      role: 'system' as const,
      content:
        'You are an expert study material generator. Extract ONLY key concepts as a JSON array of strings.'
    },
    {
      role: 'user' as const,
      content: `Extract 5-10 key concepts from this lecture as a JSON array:\n\n${transcript}`
    }
  ] as any);

  let keyConcepts: string[] = [];
  try {
    const conceptsText = (conceptsResponse.choices[0] as any).message?.content || '[]';
    keyConcepts = JSON.parse(conceptsText);
  } catch {
    keyConcepts = [];
  }

  // Generate flashcards
  const flashcardsResponse = await client.getCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You generate educational flashcards. Return ONLY valid JSON array.'
    },
    {
      role: 'user' as const,
      content: `Generate 5 flashcards (questions and answers) for this lecture. Return as JSON array with objects containing "question" and "answer" keys only:\n\n${transcript}`
    }
  ] as any);

  let flashcards: Array<{ question: string; answer: string }> = [];
  try {
    const flashcardsText = (flashcardsResponse.choices[0] as any).message?.content || '[]';
    flashcards = JSON.parse(flashcardsText);
  } catch {
    flashcards = [];
  }

  return {
    summary,
    keyConcepts,
    flashcards
  };
}

export async function generateSummary(transcript: string): Promise<string> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  const response = await client.getCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You are an expert study material generator. Create concise, clear summaries.'
    },
    {
      role: 'user' as const,
      content: `Create a clear, concise summary of this lecture transcript (max 500 words):\n\n${transcript}`
    }
  ] as any);

  return (response.choices[0] as any).message?.content || '';
}

export async function generateKeyConcepts(transcript: string): Promise<string[]> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  const response = await client.getCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You are an expert study material generator. Extract key concepts as a JSON array of strings.'
    },
    {
      role: 'user' as const,
      content: `Extract 5-10 key concepts from this lecture as a JSON array:\n\n${transcript}`
    }
  ] as any);

  try {
    const text = (response.choices[0] as any).message?.content || '[]';
    return JSON.parse(text);
  } catch {
    return [];
  }
}

export async function generateFlashcards(
  transcript: string
): Promise<Array<{ question: string; answer: string }>> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  const response = await client.getCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You generate educational flashcards. Return ONLY valid JSON array.'
    },
    {
      role: 'user' as const,
      content: `Generate 5 flashcards for this lecture. Return as JSON array with "question" and "answer":\n\n${transcript}`
    }
  ] as any);

  try {
    const text = (response.choices[0] as any).message?.content || '[]';
    return JSON.parse(text);
  } catch {
    return [];
  }
}

export async function generateChatResponse(params: {
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  temperature?: number;
}): Promise<string> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';
  const temperature = params.temperature ?? 0.6;

  const response = await client.getChatCompletions(deployment, params.messages as any, {
    temperature,
    maxTokens: 1200
  } as any);

  const content = (response.choices[0] as any)?.message?.content;
  return content || '';
}
