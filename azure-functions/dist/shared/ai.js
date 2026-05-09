"use strict";
/**
 * AI utilities for generating study materials
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateChatResponse = exports.generateFlashcards = exports.generateKeyConcepts = exports.generateSummary = exports.generateStudyMaterials = void 0;
const openai_1 = require("@azure/openai");
const env_1 = require("./env");
let openaiClient = null;
function getOpenAIClient() {
    if (!openaiClient) {
        const endpoint = env_1.envConfig.get('openaiEndpoint');
        const key = env_1.envConfig.get('openaiKey');
        if (!endpoint || !key) {
            throw new Error('Azure OpenAI not configured');
        }
        openaiClient = new openai_1.OpenAIClient(endpoint, new openai_1.AzureKeyCredential(key));
    }
    return openaiClient;
}
async function generateStudyMaterials(transcript) {
    const client = getOpenAIClient();
    const deployment = env_1.envConfig.get('openaiDeployment') || 'gpt-4';
    // Generate summary
    const summaryResponse = await client.getCompletions(deployment, [
        {
            role: 'system',
            content: 'You are an expert study material generator. Create concise, clear summaries.'
        },
        {
            role: 'user',
            content: `Create a clear, concise summary of this lecture transcript (max 500 words):\n\n${transcript}`
        }
    ]);
    const summary = summaryResponse.choices[0].message?.content || '';
    // Generate key concepts
    const conceptsResponse = await client.getCompletions(deployment, [
        {
            role: 'system',
            content: 'You are an expert study material generator. Extract ONLY key concepts as a JSON array of strings.'
        },
        {
            role: 'user',
            content: `Extract 5-10 key concepts from this lecture as a JSON array:\n\n${transcript}`
        }
    ]);
    let keyConcepts = [];
    try {
        const conceptsText = conceptsResponse.choices[0].message?.content || '[]';
        keyConcepts = JSON.parse(conceptsText);
    }
    catch {
        keyConcepts = [];
    }
    // Generate flashcards
    const flashcardsResponse = await client.getCompletions(deployment, [
        {
            role: 'system',
            content: 'You generate educational flashcards. Return ONLY valid JSON array.'
        },
        {
            role: 'user',
            content: `Generate 5 flashcards (questions and answers) for this lecture. Return as JSON array with objects containing "question" and "answer" keys only:\n\n${transcript}`
        }
    ]);
    let flashcards = [];
    try {
        const flashcardsText = flashcardsResponse.choices[0].message?.content || '[]';
        flashcards = JSON.parse(flashcardsText);
    }
    catch {
        flashcards = [];
    }
    return {
        summary,
        keyConcepts,
        flashcards
    };
}
exports.generateStudyMaterials = generateStudyMaterials;
async function generateSummary(transcript) {
    const client = getOpenAIClient();
    const deployment = env_1.envConfig.get('openaiDeployment') || 'gpt-4';
    const response = await client.getCompletions(deployment, [
        {
            role: 'system',
            content: 'You are an expert study material generator. Create concise, clear summaries.'
        },
        {
            role: 'user',
            content: `Create a clear, concise summary of this lecture transcript (max 500 words):\n\n${transcript}`
        }
    ]);
    return response.choices[0].message?.content || '';
}
exports.generateSummary = generateSummary;
async function generateKeyConcepts(transcript) {
    const client = getOpenAIClient();
    const deployment = env_1.envConfig.get('openaiDeployment') || 'gpt-4';
    const response = await client.getCompletions(deployment, [
        {
            role: 'system',
            content: 'You are an expert study material generator. Extract key concepts as a JSON array of strings.'
        },
        {
            role: 'user',
            content: `Extract 5-10 key concepts from this lecture as a JSON array:\n\n${transcript}`
        }
    ]);
    try {
        const text = response.choices[0].message?.content || '[]';
        return JSON.parse(text);
    }
    catch {
        return [];
    }
}
exports.generateKeyConcepts = generateKeyConcepts;
async function generateFlashcards(transcript) {
    const client = getOpenAIClient();
    const deployment = env_1.envConfig.get('openaiDeployment') || 'gpt-4';
    const response = await client.getCompletions(deployment, [
        {
            role: 'system',
            content: 'You generate educational flashcards. Return ONLY valid JSON array.'
        },
        {
            role: 'user',
            content: `Generate 5 flashcards for this lecture. Return as JSON array with "question" and "answer":\n\n${transcript}`
        }
    ]);
    try {
        const text = response.choices[0].message?.content || '[]';
        return JSON.parse(text);
    }
    catch {
        return [];
    }
}
exports.generateFlashcards = generateFlashcards;
async function generateChatResponse(params) {
    const client = getOpenAIClient();
    const deployment = env_1.envConfig.get('openaiDeployment') || 'gpt-4';
    const temperature = params.temperature ?? 0.6;
    const response = await client.getChatCompletions(deployment, params.messages, {
        temperature,
        maxTokens: 1200
    });
    const content = response.choices[0]?.message?.content;
    return content || '';
}
exports.generateChatResponse = generateChatResponse;
//# sourceMappingURL=ai.js.map