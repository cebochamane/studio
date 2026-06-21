/**
 * AI Chat Service
 *
 * Manages chat conversations with source-grounded AI responses.
 * Uses the AI Provider abstraction layer.
 */

import { ai, getAIProvider } from '@/ai';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export interface ChatContext {
  conversationId?: string;
  sources?: Array<{ title: string; excerpt: string }>;
}

const STUDY_SYSTEM_PROMPT = `You are Uhambo AI, a helpful South African study assistant. 
You help students understand their course material, answer questions, and provide explanations.
Always be accurate, educational, and encouraging.
When answering, reference the provided study sources when available.
If you don't know something, say so honestly.
Format responses with clear sections using markdown.`;

/**
 * Send a chat message and get an AI response.
 * Optionally includes study sources for grounded answers.
 */
export async function sendChatMessage(
  message: string,
  context?: ChatContext
): Promise<string> {
  const provider = getAIProvider();
  
  let systemPrompt = STUDY_SYSTEM_PROMPT;
  
  // If sources are provided, add them to the system prompt for grounding
  if (context?.sources && context.sources.length > 0) {
    const sourcesText = context.sources
      .map((s, i) => `[Source ${i + 1}] ${s.title}\n${s.excerpt}`)
      .join('\n\n');
    
    systemPrompt += `\n\nRelevant study sources:\n${sourcesText}\n\nBase your answer on these sources when possible.`;
  }

  return provider.chat(message, {
    systemPrompt,
    temperature: 0.6,
    maxTokens: 1500,
  });
}

/**
 * Generate a study explanation for a specific topic.
 */
export async function generateExplanation(
  topic: string,
  context?: string
): Promise<string> {
  const provider = getAIProvider();
  const prompt = context
    ? `Explain "${topic}" using the following context:\n\n${context}`
    : `Explain "${topic}" in simple terms suitable for a South African high school or university student.`;

  return provider.chat(prompt, {
    systemPrompt: 'You are an expert tutor who explains concepts clearly and simply. Use examples relevant to South African students.',
    temperature: 0.5,
    maxTokens: 1000,
  });
}

/**
 * Summarize study content into key points.
 */
export async function summarizeContent(
  content: string,
  maxLength: number = 300
): Promise<string> {
  const provider = getAIProvider();
  return provider.chat(
    `Summarize the following study content in under ${maxLength} words. Focus on key concepts and main ideas:\n\n${content}`,
    {
      systemPrompt: 'You are a study assistant that creates concise, accurate summaries.',
      temperature: 0.3,
      maxTokens: maxLength,
    }
  );
}