"""
AI-Generated Podcast Module (NotebookLM-style)

Generates engaging conversational podcasts from study materials using multiple LLM providers.
Supports: Gemini, OpenAI, Claude, Ollama
"""

from typing import List, Dict, Optional, Literal
from dataclasses import dataclass
from abc import ABC, abstractmethod
import json
import os


@dataclass
class PodcastSegment:
    """A segment of the podcast."""
    speaker: str
    text: str
    duration: float
    emotion: str = "neutral"


@dataclass
class PodcastScript:
    """Complete podcast script."""
    title: str
    segments: List[PodcastSegment]
    total_duration: float
    metadata: Dict = None


# ==================== LLM Provider Interfaces ====================

class LLMProvider(ABC):
    """Abstract base class for LLM providers."""
    
    @abstractmethod
    def generate(self, prompt: str, **kwargs) -> str:
        """Generate text from prompt."""
        pass


class GeminiProvider(LLMProvider):
    """Google Gemini provider (same as NotebookLM)."""
    
    def __init__(self, api_key: Optional[str] = None, model: str = "gemini-2.5-flash"):
        self.api_key = api_key or os.getenv("GEMINI_API_KEY")
        self.model = model
        self.client = None
        
        if self.api_key:
            try:
                import google.generativeai as genai
                genai.configure(api_key=self.api_key)
                # Use latest stable Gemini model (2.5 Flash is fast and capable)
                self.client = genai.GenerativeModel(self.model)
            except ImportError:
                print("Warning: google-generativeai not installed. Run: pip install google-generativeai")
    
    def generate(self, prompt: str, **kwargs) -> str:
        if not self.client:
            return self._fallback_generate(prompt)
        
        try:
            response = self.client.generate_content(prompt)
            return response.text
        except Exception as e:
            print(f"Gemini error: {e}")
            return self._fallback_generate(prompt)
    
    def _fallback_generate(self, prompt: str) -> str:
        return "I'm a placeholder response. Please configure Gemini API key."


class OpenAIProvider(LLMProvider):
    """OpenAI GPT provider."""
    
    def __init__(self, api_key: Optional[str] = None, model: str = "gpt-4-turbo"):
        self.api_key = api_key or os.getenv("OPENAI_API_KEY")
        self.model = model
        self.client = None
        
        if self.api_key:
            try:
                from openai import OpenAI
                self.client = OpenAI(api_key=self.api_key)
            except ImportError:
                print("Warning: openai not installed. Run: pip install openai")
    
    def generate(self, prompt: str, **kwargs) -> str:
        if not self.client:
            return self._fallback_generate(prompt)
        
        try:
            response = self.client.chat.completions.create(
                model=self.model,
                messages=[{"role": "user", "content": prompt}],
                temperature=kwargs.get("temperature", 0.7),
                max_tokens=kwargs.get("max_tokens", 2000)
            )
            return response.choices[0].message.content
        except Exception as e:
            print(f"OpenAI error: {e}")
            return self._fallback_generate(prompt)
    
    def _fallback_generate(self, prompt: str) -> str:
        return "I'm a placeholder response. Please configure OpenAI API key."


class ClaudeProvider(LLMProvider):
    """Anthropic Claude provider."""
    
    def __init__(self, api_key: Optional[str] = None, model: str = "claude-3-5-sonnet-20241022"):
        self.api_key = api_key or os.getenv("ANTHROPIC_API_KEY")
        self.model = model
        self.client = None
        
        if self.api_key:
            try:
                import anthropic
                self.client = anthropic.Anthropic(api_key=self.api_key)
            except ImportError:
                print("Warning: anthropic not installed. Run: pip install anthropic")
    
    def generate(self, prompt: str, **kwargs) -> str:
        if not self.client:
            return self._fallback_generate(prompt)
        
        try:
            response = self.client.messages.create(
                model=self.model,
                max_tokens=kwargs.get("max_tokens", 2000),
                messages=[{"role": "user", "content": prompt}]
            )
            return response.content[0].text
        except Exception as e:
            print(f"Claude error: {e}")
            return self._fallback_generate(prompt)
    
    def _fallback_generate(self, prompt: str) -> str:
        return "I'm a placeholder response. Please configure Claude API key."


class OllamaProvider(LLMProvider):
    """Ollama local LLM provider."""
    
    def __init__(self, model: str = "llama3.1", base_url: str = "http://localhost:11434"):
        self.model = model
        self.base_url = base_url
        self.available = self._check_availability()
    
    def _check_availability(self) -> bool:
        try:
            import requests
            response = requests.get(f"{self.base_url}/api/tags", timeout=2)
            return response.status_code == 200
        except:
            return False
    
    def generate(self, prompt: str, **kwargs) -> str:
        if not self.available:
            return self._fallback_generate(prompt)
        
        try:
            import requests
            response = requests.post(
                f"{self.base_url}/api/generate",
                json={
                    "model": self.model,
                    "prompt": prompt,
                    "stream": False
                },
                timeout=60
            )
            return response.json()["response"]
        except Exception as e:
            print(f"Ollama error: {e}")
            return self._fallback_generate(prompt)
    
    def _fallback_generate(self, prompt: str) -> str:
        return "I'm a placeholder response. Please install and run Ollama."


# ==================== Podcast Generator ====================

class PodcastGenerator:
    """
    Generates NotebookLM-style conversational podcasts using multiple LLM providers.
    
    Supports:
    - Google Gemini (same as NotebookLM)
    - OpenAI GPT-4
    - Anthropic Claude
    - Ollama (local)
    """
    
    def __init__(
        self,
        provider: Literal["gemini", "openai", "claude", "ollama"] = "gemini",
        host1_name: str = "Alex",
        host2_name: str = "Jordan",
        api_key: Optional[str] = None,
        **provider_kwargs
    ):
        """
        Initialize podcast generator.
        
        Args:
            provider: LLM provider to use
            host1_name: Name of first host (main explainer)
            host2_name: Name of second host (curious questioner)
            api_key: API key for the provider
            **provider_kwargs: Additional provider-specific arguments
        """
        self.host1 = host1_name
        self.host2 = host2_name
        
        # Initialize LLM provider
        if provider == "gemini":
            self.llm = GeminiProvider(api_key)
        elif provider == "openai":
            self.llm = OpenAIProvider(api_key, **provider_kwargs)
        elif provider == "claude":
            self.llm = ClaudeProvider(api_key, **provider_kwargs)
        elif provider == "ollama":
            self.llm = OllamaProvider(**provider_kwargs)
        else:
            raise ValueError(f"Unknown provider: {provider}")
        
        self.provider_name = provider
    
    def generate(
        self,
        content: str,
        topic: str,
        duration_target: int = 300,  # 5 minutes
        style: str = "educational",  # educational, casual, deep-dive
        prompt_variant: str = "v1"
    ) -> PodcastScript:
        """
        Generate a NotebookLM-style podcast from content.
        
        Args:
            content: Source material (study notes, articles, etc.)
            topic: Main topic/title
            duration_target: Target duration in seconds
            style: Podcast style
            
        Returns:
            Complete podcast script
        """
        # Create prompt for LLM
        prompt = self._create_podcast_prompt(content, topic, duration_target, style, prompt_variant)
        
        # Generate script using LLM
        llm_response = self.llm.generate(prompt, temperature=0.8, max_tokens=3000)
        
        # Parse LLM response into segments
        segments = self._parse_llm_response(llm_response)
        
        # Calculate total duration
        total_duration = sum(seg.duration for seg in segments)
        
        return PodcastScript(
            title=f"Understanding {topic}",
            segments=segments,
            total_duration=total_duration,
            metadata={
                "provider": self.provider_name,
                "style": style,
                "topic": topic
            }
        )
    
    def _create_podcast_prompt(
        self,
        content: str,
        topic: str,
        duration_target: int,
        style: str,
        prompt_variant: str
    ) -> str:
        """Create the prompt for LLM to generate podcast script."""
        
        word_count = int(duration_target / 2.5)  # ~150 words per minute / 2 speakers

        variant_instructions = ""
        if prompt_variant == "v1":
            variant_instructions = ""
        elif prompt_variant == "concise":
            variant_instructions = "\n- Keep answers tight: prefer short turns and avoid repeating points\n- Minimize filler and greetings; get into the topic quickly"
        elif prompt_variant == "structured":
            variant_instructions = "\n- Use a clear arc: setup, 3 key ideas, quick recap\n- Make sure each key idea includes one concrete example or analogy"
        else:
            raise ValueError(f"Unknown prompt_variant: {prompt_variant}")

        prompt = f"""You are creating a NotebookLM-style conversational podcast script about "{topic}".

CONTENT TO DISCUSS:
{content}

INSTRUCTIONS:
- Create a natural, engaging conversation between two hosts: {self.host1} (main explainer) and {self.host2} (curious questioner)
- {self.host1} explains concepts clearly and enthusiastically
- {self.host2} asks clarifying questions and makes connections
- Target length: approximately {word_count} words ({duration_target} seconds)
- Style: {style}
- Use natural speech patterns, contractions, and conversational language
- Include moments of excitement, realization, and curiosity
- Break down complex concepts with analogies and examples
{variant_instructions}

FORMAT YOUR RESPONSE EXACTLY LIKE THIS:
[{self.host1}]: Opening statement or question
[{self.host2}]: Response or follow-up question
[{self.host1}]: Explanation
[{self.host2}]: Reaction or clarification
... continue the conversation ...
[{self.host1}]: Closing statement

Make it sound like a real, engaging conversation between two people who are genuinely interested in the topic!"""
        
        return prompt
    
    def _parse_llm_response(self, response: str) -> List[PodcastSegment]:
        """Parse LLM response into podcast segments."""
        segments = []
        lines = response.strip().split('\n')
        
        for line in lines:
            line = line.strip()
            if not line:
                continue
            
            # Parse format: [Speaker]: Text
            if line.startswith('[') and ']:' in line:
                speaker_end = line.index(']')
                speaker = line[1:speaker_end].strip()
                text = line[speaker_end + 2:].strip()
                
                if text and (speaker == self.host1 or speaker == self.host2):
                    # Estimate duration (150 words per minute = 2.5 words per second)
                    word_count = len(text.split())
                    duration = word_count / 2.5
                    
                    # Detect emotion from text
                    emotion = self._detect_emotion(text)
                    
                    segments.append(PodcastSegment(
                        speaker=speaker,
                        text=text,
                        duration=duration,
                        emotion=emotion
                    ))
        
        # Fallback if parsing fails
        if not segments:
            segments = self._create_fallback_segments(response)
        
        return segments
    
    def _detect_emotion(self, text: str) -> str:
        """Detect emotion from text content."""
        text_lower = text.lower()
        
        if any(word in text_lower for word in ['!', 'wow', 'amazing', 'incredible', 'fascinating']):
            return "excited"
        elif any(word in text_lower for word in ['?', 'how', 'why', 'what', 'wait']):
            return "curious"
        elif any(word in text_lower for word in ['exactly', 'right', 'yes', 'absolutely']):
            return "agreeing"
        elif any(word in text_lower for word in ['hmm', 'interesting', 'i see', 'that makes sense']):
            return "thoughtful"
        else:
            return "neutral"
    
    def _create_fallback_segments(self, content: str) -> List[PodcastSegment]:
        """Create fallback segments if LLM parsing fails."""
        segments = []
        
        segments.append(PodcastSegment(
            self.host1,
            f"Hey {self.host2}, let's talk about this fascinating topic!",
            3.0,
            "excited"
        ))
        
        segments.append(PodcastSegment(
            self.host2,
            "Sounds great! What should we know?",
            2.5,
            "curious"
        ))
        
        # Split content into chunks
        sentences = content.split('.')[:5]
        for i, sentence in enumerate(sentences):
            if sentence.strip():
                speaker = self.host1 if i % 2 == 0 else self.host2
                segments.append(PodcastSegment(
                    speaker,
                    sentence.strip() + '.',
                    len(sentence.split()) / 2.5,
                    "explanatory"
                ))
        
        segments.append(PodcastSegment(
            self.host1,
            "And that wraps up our discussion!",
            2.5,
            "conclusive"
        ))
        
        return segments
    
    def to_ssml(self, script: PodcastScript) -> str:
        """Convert script to SSML for TTS."""
        ssml = ['<speak>']
        
        for seg in script.segments:
            # Choose voice based on speaker
            voice = "en-US-Neural2-A" if seg.speaker == self.host1 else "en-US-Neural2-C"
            
            # Adjust prosody based on emotion
            rate = "medium"
            pitch = "medium"
            
            if seg.emotion == "excited":
                rate = "fast"
                pitch = "+2st"
            elif seg.emotion == "thoughtful":
                rate = "slow"
            elif seg.emotion == "curious":
                pitch = "+1st"
            
            ssml.append(f'<voice name="{voice}">')
            ssml.append(f'<prosody rate="{rate}" pitch="{pitch}">{seg.text}</prosody>')
            ssml.append('</voice>')
            ssml.append('<break time="500ms"/>')
        
        ssml.append('</speak>')
        return ''.join(ssml)
    
    def export_script(self, script: PodcastScript, filepath: str):
        """Export script to JSON."""
        data = {
            'title': script.title,
            'total_duration': script.total_duration,
            'metadata': script.metadata,
            'segments': [
                {
                    'speaker': s.speaker,
                    'text': s.text,
                    'duration': s.duration,
                    'emotion': s.emotion
                }
                for s in script.segments
            ]
        }
        
        with open(filepath, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
    
    def export_text(self, script: PodcastScript) -> str:
        """Export script as readable text."""
        lines = [f"# {script.title}", "", f"Duration: {script.total_duration:.1f} seconds", ""]
        
        for seg in script.segments:
            lines.append(f"**{seg.speaker}**: {seg.text}")
            lines.append("")
        
        return '\n'.join(lines)


# ==================== Example Usage ====================

if __name__ == "__main__":
    print("Uhambo AI Podcast Generator - Multi-LLM Support\n")
    
    # Example content
    content = """
    Python is a high-level, interpreted programming language known for its simplicity and readability.
    It was created by Guido van Rossum and first released in 1991.
    
    Machine learning is a subset of artificial intelligence that enables systems to learn and improve 
    from experience without being explicitly programmed. It uses algorithms to identify patterns in data.
    
    Neural networks are computing systems inspired by biological neural networks in animal brains.
    They consist of layers of interconnected nodes that process information.
    """
    
    topic = "Python and Machine Learning Basics"
    
    # Try different providers
    providers = ["gemini", "openai", "claude", "ollama"]
    
    for provider in providers:
        print(f"\n{'='*60}")
        print(f"Testing with {provider.upper()}")
        print('='*60)
        
        try:
            gen = PodcastGenerator(provider=provider)
            script = gen.generate(content, topic, duration_target=180)
            
            print(f"\nTitle: {script.title}")
            print(f"Duration: {script.total_duration:.1f}s")
            print(f"Segments: {len(script.segments)}\n")
            
            # Show first 3 segments
            for seg in script.segments[:3]:
                print(f"[{seg.speaker}] ({seg.emotion}): {seg.text[:80]}...")
            
            print(f"\n... ({len(script.segments) - 3} more segments)")
            
        except Exception as e:
            print(f"Error with {provider}: {e}")
    
    print("\n" + "="*60)
    print("To use a specific provider, set API keys:")
    print("  export GEMINI_API_KEY='your-key'")
    print("  export OPENAI_API_KEY='your-key'")
    print("  export ANTHROPIC_API_KEY='your-key'")
    print("Or run Ollama locally: ollama run llama3.1")
