import { app, HttpRequest, HttpResponseInit, InvocationContext } from '@azure/functions';
import { OpenAIClient, AzureKeyCredential } from '@azure/openai';
import jwt from 'jsonwebtoken';

// Azure OpenAI configuration
const openaiClient = new OpenAIClient(
    process.env.AZURE_OPENAI_ENDPOINT!,
    new AzureKeyCredential(process.env.OPENAI_API_KEY!)
);

/**
 * Get Study Tip Function
 * GET /api/getStudyTip
 * Requires JWT authentication
 * Uses Azure OpenAI to generate personalized study tips
 */
export async function getStudyTip(request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
    context.log('GetStudyTip function processed request');

    try {
        // Extract JWT token from Authorization header
        const authHeader = request.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return {
                status: 401,
                jsonBody: {
                    success: false,
                    error: 'Authorization token required'
                }
            };
        }

        const token = authHeader.substring(7);
        const decodedToken = jwt.verify(token, process.env.JWT_SECRET!) as any;
        const { userId, gradeLevel } = decodedToken;

        // Get user's recent progress for context
        // This would typically come from your database
        const userContext = `
            Student in grade ${gradeLevel || 'unknown'}
            Looking for personalized study advice
            Focus areas: Mathematics, Science, Languages
        `;

        // Generate study tip using Azure OpenAI
        const completion = await openaiClient.getChatCompletions(
            process.env.AZURE_OPENAI_DEPLOYMENT_NAME!, // e.g., "gpt-4"
            [
                {
                    role: "system",
                    content: "You are a helpful educational assistant specializing in South African high school curriculum. Provide concise, actionable study tips. Keep responses under 150 words. Focus on effective learning strategies specific to the student's grade level and subjects."
                },
                {
                    role: "user",
                    content: `Provide a personalized study tip for: ${userContext}`
                }
            ],
            {
                maxTokens: 150,
                temperature: 0.7,
                topP: 1.0,
                frequencyPenalty: 0.0,
                presencePenalty: 0.0
            }
        );

        const studyTip = completion.choices[0]?.message?.content || "Keep studying consistently and take regular breaks to maintain focus!";

        return {
            status: 200,
            jsonBody: {
                success: true,
                data: {
                    studyTip: studyTip.trim(),
                    generatedAt: new Date().toISOString(),
                    type: 'ai_generated'
                }
            }
        };

    } catch (error: any) {
        context.log('Error in getStudyTip function:', error);
        
        if (error.name === 'JsonWebTokenError') {
            return {
                status: 401,
                jsonBody: {
                    success: false,
                    error: 'Invalid or expired token'
                }
            };
        }

        // Fallback tip if AI service fails
        return {
            status: 200,
            jsonBody: {
                success: true,
                data: {
                    studyTip: "Use the Pomodoro Technique: Study for 25 minutes, then take a 5-minute break. This helps maintain focus and prevents burnout.",
                    generatedAt: new Date().toISOString(),
                    type: 'fallback'
                }
            }
        };
    }
};

app.http('getStudyTip', {
    methods: ['GET'],
    authLevel: 'anonymous',
    handler: getStudyTip
});
