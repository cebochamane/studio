/**
 * AI utilities for generating study materials
 */

import { OpenAIClient, AzureKeyCredential } from '@azure/openai';
import { envConfig } from './env';
import { StudyMaterial } from './types';

/** Extract text content from the first choice of an OpenAI completion response */
function choiceContent(choices: Array<{ message?: { content?: string | null } }>): string {
  return choices[0]?.message?.content ?? '';
}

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
  const summaryResponse = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You are an expert study material generator. Create concise, clear summaries.'
    },
    {
      role: 'user' as const,
      content: `Create a clear, concise summary of this lecture transcript (max 500 words):\n\n${transcript}`
    }
  ]);

  const summary = choiceContent(summaryResponse.choices);

  // Generate key concepts
  const conceptsResponse = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content:
        'You are an expert study material generator. Extract ONLY key concepts as a JSON array of strings.'
    },
    {
      role: 'user' as const,
      content: `Extract 5-10 key concepts from this lecture as a JSON array:\n\n${transcript}`
    }
  ]);

  let keyConcepts: string[] = [];
  try {
    const conceptsText = choiceContent(conceptsResponse.choices) || '[]';
    keyConcepts = JSON.parse(conceptsText);
  } catch {
    keyConcepts = [];
  }

  // Generate flashcards
  const flashcardsResponse = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You generate educational flashcards. Return ONLY valid JSON array.'
    },
    {
      role: 'user' as const,
      content: `Generate 5 flashcards (questions and answers) for this lecture. Return as JSON array with objects containing "question" and "answer" keys only:\n\n${transcript}`
    }
  ]);

  let flashcards: Array<{ question: string; answer: string }> = [];
  try {
    const flashcardsText = choiceContent(flashcardsResponse.choices) || '[]';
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

  const response = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You are an expert study material generator. Create concise, clear summaries.'
    },
    {
      role: 'user' as const,
      content: `Create a clear, concise summary of this lecture transcript (max 500 words):\n\n${transcript}`
    }
  ]);

  return choiceContent(response.choices);
}

export async function generateKeyConcepts(transcript: string): Promise<string[]> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  const response = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You are an expert study material generator. Extract key concepts as a JSON array of strings.'
    },
    {
      role: 'user' as const,
      content: `Extract 5-10 key concepts from this lecture as a JSON array:\n\n${transcript}`
    }
  ]);

  try {
    const text = choiceContent(response.choices) || '[]';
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

  const response = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content: 'You generate educational flashcards. Return ONLY valid JSON array.'
    },
    {
      role: 'user' as const,
      content: `Generate 5 flashcards for this lecture. Return as JSON array with "question" and "answer":\n\n${transcript}`
    }
  ]);

  try {
    const text = choiceContent(response.choices) || '[]';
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

  const response = await client.getChatCompletions(deployment, params.messages, {
    temperature,
    maxTokens: 1200
  });

  return choiceContent(response.choices);
}

// ── AI Content Generation Helpers ──────────────────────────────────

export interface AIFlashcard {
  question: string;
  answer: string;
  cardType: 'definition' | 'concept' | 'process' | 'formula';
  difficulty: 'easy' | 'medium' | 'hard';
  topic: string;
}

export interface AIQuizQuestion {
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctOption: 'A' | 'B' | 'C' | 'D';
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard' | 'exam';
  topic: string;
}

export interface AIMockExamQuestion {
  section: 'A' | 'B' | 'C';
  question: string;
  marks: number;
  options?: string[];   // For MCQ section
  correctAnswer?: string;
  guidance?: string;     // For essay/short answer
}

/**
 * Generate structured flashcards from course content using OpenAI.
 */
export async function generateCourseFlashcards(
  content: string,
  cardCount: number = 10,
  weakTopics?: string[]
): Promise<AIFlashcard[]> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  const weakTopicHint = weakTopics?.length
    ? `\n\nPrioritize these weak topics: ${weakTopics.join(', ')}.`
    : '';

  const response = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content: `You generate educational flashcards from course content. Return ONLY a valid JSON array.
Each object must have: "question", "answer", "cardType" (one of: definition, concept, process, formula), "difficulty" (one of: easy, medium, hard), "topic".
Generate a mix of card types. Be specific and educational.`
    },
    {
      role: 'user' as const,
      content: `Generate ${cardCount} flashcards from this course content:${weakTopicHint}\n\n${content.slice(0, 6000)}`
    }
  ]);

  try {
    const text = choiceContent(response.choices) || '[]';
    const cards = JSON.parse(text);
    return Array.isArray(cards) ? cards : [];
  } catch {
    return [];
  }
}

/**
 * Generate structured MCQ quiz questions from course content using OpenAI.
 */
export async function generateCourseQuiz(
  content: string,
  questionCount: number = 5,
  difficulty: string = 'medium',
  weakTopics?: string[]
): Promise<AIQuizQuestion[]> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  const weakTopicHint = weakTopics?.length
    ? `\n\nPrioritize these weak topics: ${weakTopics.join(', ')}.`
    : '';

  const response = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content: `You generate multiple-choice quiz questions from course content. Return ONLY a valid JSON array.
Each object must have: "question", "optionA", "optionB", "optionC", "optionD", "correctOption" (one of: A, B, C, D), "explanation", "difficulty" (one of: easy, medium, hard, exam), "topic".
Ensure distractors are plausible but clearly wrong. Explanations should clarify why the correct answer is right.`
    },
    {
      role: 'user' as const,
      content: `Generate ${questionCount} ${difficulty}-difficulty MCQ questions from this course content:${weakTopicHint}\n\n${content.slice(0, 6000)}`
    }
  ]);

  try {
    const text = choiceContent(response.choices) || '[]';
    const questions = JSON.parse(text);
    return Array.isArray(questions) ? questions : [];
  } catch {
    return [];
  }
}

/**
 * Generate a podcast/revision script from course content using OpenAI.
 */
export async function generatePodcastScript(
  content: string,
  podcastType: 'topic' | 'revision' | 'weekly',
  topic?: string
): Promise<string> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  let systemPrompt: string;
  let userPrompt: string;

  switch (podcastType) {
    case 'topic':
      systemPrompt = 'You write engaging educational podcast scripts. Write a focused 5-minute script on a specific topic. Use conversational tone with clear explanations. Include an intro, main content, and summary.';
      userPrompt = `Write a podcast script focused on the topic: "${topic || 'the key concept'}".\n\nCourse content:\n${content.slice(0, 5000)}`;
      break;
    case 'revision':
      systemPrompt = 'You write comprehensive exam revision podcast scripts. Cover all key topics systematically. Use clear, memorable explanations. Include exam tips and common mistakes to avoid.';
      userPrompt = `Write a comprehensive exam revision podcast script covering all key topics.\n\nCourse content:\n${content.slice(0, 5000)}`;
      break;
    case 'weekly':
      systemPrompt = 'You write weekly study recap podcast scripts. Summarize the week\'s learning, highlight key takeaways, and preview what\'s coming next. Keep it encouraging and structured.';
      userPrompt = `Write a weekly study recap podcast script.\n\nCourse content:\n${content.slice(0, 5000)}`;
      break;
  }

  const response = await client.getChatCompletions(deployment, [
    { role: 'system' as const, content: systemPrompt },
    { role: 'user' as const, content: userPrompt }
  ]);

  return choiceContent(response.choices) || '';
}

/**
 * Generate a structured mock exam paper from course content using OpenAI.
 */
export async function generateMockExamPaper(
  content: string,
  assessments: Array<{ name: string; type: string; weight: number }>,
  difficulty: string = 'medium',
  weakTopics?: string[]
): Promise<AIMockExamQuestion[]> {
  const client = getOpenAIClient();
  const deployment = envConfig.get('openaiDeployment') || 'gpt-4';

  const weakTopicHint = weakTopics?.length
    ? `\n\nPrioritize these weak areas: ${weakTopics.join(', ')}.`
    : '';

  const assessmentStructure = assessments.map(a =>
    `- ${a.name} (${a.type}, ${a.weight}% weight)`
  ).join('\n');

  const response = await client.getChatCompletions(deployment, [
    {
      role: 'system' as const,
      content: `You generate mock exam papers from course content. Return ONLY a valid JSON array.
Each object must have: "section" (A, B, or C), "question", "marks", and optionally "options" (for MCQs), "correctAnswer", "guidance" (for essays).
Section A: 10 MCQs (1 mark each) — 4 options each.
Section B: 5 short-answer questions (5 marks each).
Section C: 3 essay/long-answer questions (10-15 marks each).
Mirror the course assessment structure. ${weakTopicHint}`
    },
    {
      role: 'user' as const,
      content: `Generate a mock exam paper for this course.\n\nAssessment structure:\n${assessmentStructure}\n\nDifficulty: ${difficulty}\n\nCourse content:\n${content.slice(0, 6000)}`
    }
  ]);

  try {
    const text = choiceContent(response.choices) || '[]';
    const questions = JSON.parse(text);
    return Array.isArray(questions) ? questions : [];
  } catch {
    return [];
  }
}
