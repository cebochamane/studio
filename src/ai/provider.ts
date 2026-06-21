/**
 * AI Provider Interface
 *
 * Defines the contract for all AI providers in the Uhambo platform.
 * Supports dependency injection for testability and provider swapping.
 *
 * Implementations:
 * - Azure OpenAI (primary)
 * - OpenAI (direct)
 * - Anthropic (future)
 * - NVIDIA (future)
 */

export interface ChatOptions {
  temperature?: number;
  maxTokens?: number;
  systemPrompt?: string;
  deploymentName?: string;
}

export interface CompletionOptions {
  temperature?: number;
  maxTokens?: number;
}

export interface AIProvider {
  /** Send a chat message and get a response */
  chat(prompt: string, options?: ChatOptions): Promise<string>;

  /** Generate a structured completion (JSON mode) */
  complete<T = Record<string, unknown>>(
    systemPrompt: string,
    userPrompt: string,
    options?: CompletionOptions
  ): Promise<T>;

  /** Generate embeddings for a text */
  embed(text: string): Promise<number[]>;

  /** Check if the provider is healthy/configured */
  healthCheck(): Promise<boolean>;

  /** Get provider name for logging/metrics */
  readonly name: string;
}