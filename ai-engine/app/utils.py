"""Shared utilities for AI and external service integrations"""

import logging
from typing import Optional
from openai import OpenAI, AzureOpenAI
from anthropic import Anthropic
import google.generativeai as genai
from groq import Groq
import os

logger = logging.getLogger(__name__)

class AIProviderFactory:
    """Factory for initializing AI provider clients"""
    
    @staticmethod
    def get_openai_client(azure: bool = False) -> Optional[OpenAI | AzureOpenAI]:
        """Initialize OpenAI or Azure OpenAI client"""
        try:
            if azure:
                return AzureOpenAI(
                    api_key=os.getenv("AZURE_OPENAI_API_KEY"),
                    api_version="2024-02-15-preview",
                    azure_endpoint=os.getenv("AZURE_OPENAI_ENDPOINT")
                )
            else:
                return OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        except Exception as e:
            logger.error(f"Failed to initialize OpenAI client: {e}")
            return None
    
    @staticmethod
    def get_anthropic_client() -> Optional[Anthropic]:
        """Initialize Anthropic client"""
        try:
            return Anthropic(api_key=os.getenv("ANTHROPIC_API_KEY"))
        except Exception as e:
            logger.error(f"Failed to initialize Anthropic client: {e}")
            return None
    
    @staticmethod
    def get_google_client() -> Optional[genai.GenerativeModel]:
        """Initialize Google Generative AI client"""
        try:
            api_key = os.getenv("GOOGLE_API_KEY")
            genai.configure(api_key=api_key)
            return genai.GenerativeModel('gemini-pro')
        except Exception as e:
            logger.error(f"Failed to initialize Google Generative AI: {e}")
            return None
    
    @staticmethod
    def get_groq_client() -> Optional[Groq]:
        """Initialize Groq client"""
        try:
            return Groq(api_key=os.getenv("GROQ_API_KEY"))
        except Exception as e:
            logger.error(f"Failed to initialize Groq client: {e}")
            return None


class PromptTemplates:
    """Reusable prompts for content generation"""
    
    PODCAST_SCRIPT = """
You are a podcast script writer. Create an engaging podcast script based on the lecture content.
Split the script among {num_speakers} speakers: {speaker_names}

Lecture content:
{transcript}

Requirements:
- Script length: approximately {duration_minutes} minutes
- Make it conversational and engaging
- Include natural back-and-forth dialogue
- Clearly mark speaker names (e.g., [Professor]:, [Student]:)
- Include interesting transitions and summaries

Generate the podcast script:
"""
    
    SUMMARY = """
Create a concise summary of the following lecture content.
Focus on the main ideas and key takeaways.

Content:
{transcript}

Summary (2-3 paragraphs):
"""
    
    QUIZ = """
Create 5 multiple-choice quiz questions based on the following lecture.
For each question, provide 4 options and indicate the correct answer.

Content:
{transcript}

Format each question as:
Q1: [Question]
a) [Option A]
b) [Option B]
c) [Option C]
d) [Option D]
Correct: [a/b/c/d]

Generate the quiz:
"""
    
    FLASHCARDS = """
Create 8 flashcard study cards from this lecture content.
Each card should have a question on the front and answer on the back.

Content:
{transcript}

Format as:
CARD 1
Front: [Question]
Back: [Answer]

Generate flashcards:
"""
    
    KEY_CONCEPTS = """
Extract and explain the 5-7 most important concepts from this lecture.
For each concept, provide a clear definition and explain its significance.

Content:
{transcript}

Format as:
CONCEPT 1: [Name]
Definition: [Clear definition]
Significance: [Why it matters]

Generate key concepts:
"""
    
    TIMELINE = """
Create a timeline of important events, developments, or concepts from this lecture.
Organize them chronologically or by logical sequence.

Content:
{transcript}

Format as:
[Period/Time]: [Event/Development]
- [Brief explanation]

Generate timeline:
"""


def get_ai_response(
    prompt: str,
    provider: str = "openai",
    temperature: float = 0.7,
    max_tokens: int = 2000
) -> Optional[str]:
    """Get response from selected AI provider - SYNCHRONOUS wrapper for quick calls"""
    try:
        if provider == "openai":
            client = AIProviderFactory.get_openai_client()
            if not client:
                return None
            response = client.chat.completions.create(
                model="gpt-4",
                messages=[{"role": "user", "content": prompt}],
                temperature=temperature,
                max_tokens=max_tokens
            )
            return response.choices[0].message.content
        
        elif provider == "anthropic":
            client = AIProviderFactory.get_anthropic_client()
            if not client:
                return None
            response = client.messages.create(
                model="claude-3-sonnet-20240229",
                max_tokens=max_tokens,
                messages=[{"role": "user", "content": prompt}],
                temperature=temperature
            )
            return response.content[0].text
        
        elif provider == "google":
            client = AIProviderFactory.get_google_client()
            if not client:
                return None
            response = client.generate_content(prompt)
            return response.text
        
        elif provider == "groq":
            client = AIProviderFactory.get_groq_client()
            if not client:
                return None
            response = client.chat.completions.create(
                model="mixtral-8x7b-32768",
                messages=[{"role": "user", "content": prompt}],
                temperature=temperature,
                max_tokens=max_tokens
            )
            return response.choices[0].message.content
        
        else:
            logger.error(f"Unknown AI provider: {provider}")
            return None
    
    except Exception as e:
        logger.error(f"Error calling {provider}: {e}")
        return None
