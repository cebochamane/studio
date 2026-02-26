import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { message, subject, grade } = await request.json();

    if (!message) {
      return NextResponse.json(
        { error: 'Message is required' },
        { status: 400 }
      );
    }

    // Prepare the prompt with context
    let contextPrompt = `You are a helpful AI tutor specializing in the South African NSC curriculum.`;
    
    if (subject) {
      contextPrompt += ` The subject is ${subject}.`;
    }
    
    if (grade) {
      contextPrompt += ` The grade level is ${grade}.`;
    }
    
    contextPrompt += ` Please provide clear, accurate, and educational responses that align with the curriculum standards.`;

    const fullPrompt = `${contextPrompt}\n\nQuestion: ${message}\n\nAnswer:`;

    // Call your Ollama API
    const ollamaResponse = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'sa-tutor',
        prompt: fullPrompt,
        stream: false,
        options: {
          temperature: 0.7,
          top_p: 0.9,
          max_tokens: 500,
        },
      }),
    });

    if (!ollamaResponse.ok) {
      console.error('Ollama API error:', ollamaResponse.statusText);
      throw new Error('Failed to get response from AI model');
    }

    const ollamaData = await ollamaResponse.json();
    const response = ollamaData.response || 'I apologize, but I encountered an error processing your request.';

    return NextResponse.json({ response });
  } catch (error) {
    console.error('Chat API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
