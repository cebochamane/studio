/**
 * Azure OpenAI Provider Implementation
 *
 * Implements the AIProvider interface for Azure OpenAI.
 * Delegates AI calls through the backend API (the frontend
 * should not hold Azure OpenAI keys directly).
 *
 * Configuration via environment variables:
 * - VITE_AZURE_OPENAI_ENDPOINT
 * - VITE_AZURE_OPENAI_DEPLOYMENT
 * - VITE_AZURE_OPENAI_EMBEDDING_DEPLOYMENT
 */

import { apiPost, apiGet } from '@/lib/api';
import { AIProvider, ChatOptions, CompletionOptions } from './provider';

interface AzureOpenAIConfig {
  endpoint: string;
  deploymentName: string;
  embeddingDeploymentName: string;
}

export class AzureOpenAIProvider implements AIProvider {
  readonly name = 'azure-openai';

  private config: AzureOpenAIConfig = {
    endpoint: import.meta.env.VITE_AZURE_OPENAI_ENDPOINT || '',
    deploymentName: import.meta.env.VITE_AZURE_OPENAI_DEPLOYMENT || 'gpt-4',
    embeddingDeploymentName: import.meta.env.VITE_AZURE_OPENAI_EMBEDDING_DEPLOYMENT || 'text-embedding-ada-002',
  };

  async chat(prompt: string, options?: ChatOptions): Promise<string> {
    try {
      // Use the backend proxy endpoint for AI chat
      const response = await apiPost<{ message: string }>('ai/chat', {
        prompt,
        systemPrompt: options?.systemPrompt,
        temperature: options?.temperature ?? 0.7,
        maxTokens: options?.maxTokens ?? 1200,
        deploymentName: options?.deploymentName,
      });

      if (!response.success || !response.data) {
        throw new Error(response.error || 'AI chat failed');
      }

      return response.data.message;
    } catch (error) {
      console.error('[AzureOpenAI] Chat completion failed:', error);
      throw new Error(`AI chat failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async complete<T = Record<string, unknown>>(
    systemPrompt: string,
    userPrompt: string,
    options?: CompletionOptions
  ): Promise<T> {
    try {
      // Use the backend proxy endpoint for structured completions
      const response = await apiPost<{ result: T }>('ai/complete', {
        systemPrompt,
        userPrompt,
        temperature: options?.temperature ?? 0.3,
        maxTokens: options?.maxTokens ?? 2000,
      });

      if (!response.success || !response.data) {
        throw new Error(response.error || 'AI completion failed');
      }

      return response.data.result;
    } catch (error) {
      console.error('[AzureOpenAI] Structured completion failed:', error);
      throw new Error(`AI completion failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async embed(text: string): Promise<number[]> {
    try {
      const response = await apiPost<{ embedding: number[] }>('ai/embed', {
        text,
        deploymentName: this.config.embeddingDeploymentName,
      });

      if (!response.success || !response.data) {
        throw new Error(response.error || 'AI embedding failed');
      }

      return response.data.embedding;
    } catch (error) {
      console.error('[AzureOpenAI] Embedding failed:', error);
      throw new Error(`AI embedding failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      const response = await apiGet<{ configured: boolean }>('ai/health');
      return response.success && response.data?.configured === true;
    } catch {
      return false;
    }
  }
}