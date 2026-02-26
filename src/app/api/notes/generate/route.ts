import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { title, content, subject, grade } = await request.json();

    if (!title || !content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      );
    }

    // Prepare the prompt for AI enhancement
    let contextPrompt = `You are a helpful AI assistant for educational note-taking. Enhance the following note for a South African NSC curriculum student.`;
    
    if (subject) {
      contextPrompt += ` The subject is ${subject}.`;
    }
    
    if (grade) {
      contextPrompt += ` The grade level is ${grade}.`;
    }
    
    contextPrompt += ` Please improve the note by:
1. Adding more detailed explanations where needed
2. Including relevant examples
3. Organizing the content with clear structure
4. Adding key definitions
5. Ensuring the content aligns with curriculum standards

Original note:
Title: ${title}
Content: ${content}

Enhanced note:`;

    // Call your Ollama API
    const ollamaResponse = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'sa-tutor',
        prompt: contextPrompt,
        stream: false,
        options: {
          temperature: 0.3,
          top_p: 0.9,
          max_tokens: 1000,
        },
      }),
    });

    if (!ollamaResponse.ok) {
      console.error('Ollama API error:', ollamaResponse.statusText);
      throw new Error('Failed to get response from AI model');
    }

    const ollamaData = await ollamaResponse.json();
    const enhancedContent = ollamaData.response || content;

    return NextResponse.json({ content: enhancedContent });
  } catch (error) {
    console.error('Note generation API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
