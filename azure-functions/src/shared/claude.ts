import Anthropic from '@anthropic-ai/sdk';
import { envConfig } from './env';

let client: Anthropic | null = null;

function getClient(): Anthropic {
  if (!client) {
    const key = envConfig.getOptional('anthropicKey');
    if (!key) throw new Error('ANTHROPIC_API_KEY not configured');
    client = new Anthropic({ apiKey: key });
  }
  return client;
}

/**
 * Send the draft podcast script + original source text to Claude for fact-checking.
 * Claude corrects factual inaccuracies while preserving the [Host]/[Guest] format
 * and the conversational tone. Returns the corrected script verbatim.
 */
export async function factcheckPodcastScript(
  draft: string,
  sourceText: string
): Promise<string> {
  const c = getClient();

  const message = await c.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 4096,
    messages: [
      {
        role: 'user',
        content: `You are a fact-checker for educational podcast scripts.

Review the podcast script below against the provided source material. Correct any factual inaccuracies, unsupported claims, or misleading statements. Preserve the [Host]: / [Guest]: speaker format and the conversational educational tone. Do not alter accurate content or change the structure.

Return ONLY the corrected script — no preamble, no commentary, no markdown fences.

SOURCE TEXT:
${sourceText.slice(0, 8000)}

PODCAST SCRIPT:
${draft}`,
      },
    ],
  });

  const block = message.content[0];
  if (!block || block.type !== 'text') {
    throw new Error('Unexpected response structure from Claude');
  }
  return block.text.trim();
}
