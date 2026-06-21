/**
 * AI Provider Module — Uhambo AI Abstraction Layer
 *
 * Provides a unified interface for all AI operations across the platform.
 * Currently supports Azure OpenAI with extensibility for other providers.
 *
 * Usage:
 *   import { ai } from '@/ai';
 *   const response = await ai.chat('Explain quantum physics');
 *
 * Configuration:
 *   VITE_AZURE_OPENAI_ENDPOINT=https://your-resource.openai.azure.com/
 *   VITE_AZURE_OPENAI_KEY=your-api-key
 *   VITE_AZURE_OPENAI_DEPLOYMENT=gpt-4 (default)
 */

import { AIProvider } from './provider';
import { AzureOpenAIProvider } from './azureOpenai';

// Singleton provider instance
let _provider: AIProvider | null = null;

/**
 * Get the configured AI provider.
 * Throws if no provider is configured.
 */
export function getAIProvider(): AIProvider {
  if (!_provider) {
    _provider = createProvider();
  }
  return _provider;
}

/**
 * Create a new AI provider instance based on environment configuration.
 * Extend this function to add support for other providers.
 */
function createProvider(): AIProvider {
  // Azure OpenAI is the default/primary provider
  const endpoint = import.meta.env.VITE_AZURE_OPENAI_ENDPOINT;

  if (endpoint) {
    return new AzureOpenAIProvider();
  }

  // Future: Check for other providers here (OpenAI, Anthropic, etc.)

  throw new Error(
    'No AI provider configured. Set VITE_AZURE_OPENAI_ENDPOINT environment variable.'
  );
}

/**
 * Set a custom AI provider (for testing or DI).
 */
export function setAIProvider(provider: AIProvider): void {
  _provider = provider;
}

/**
 * Reset the AI provider (forces re-creation on next get).
 */
export function resetAIProvider(): void {
  _provider = null;
}

/**
 * Convenience wrapper — delegates to the active provider.
 */
export const ai: AIProvider = new Proxy({} as AIProvider, {
  get(_target, prop: keyof AIProvider) {
    const provider = getAIProvider();
    if (typeof provider[prop] === 'function') {
      return (provider[prop] as unknown as Function).bind(provider);
    }
    return provider[prop];
  },
});

// Re-export types
export type { AIProvider, ChatOptions, CompletionOptions } from './provider';