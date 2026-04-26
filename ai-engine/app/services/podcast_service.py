"""Podcast generation service with ElevenLabs TTS integration"""

import logging
from datetime import datetime
from typing import Optional, Dict, List
from app.models import PodcastRequest, PodcastResponse, PodcastSpeaker
from app.utils import PromptTemplates, get_ai_response
from app.models_db import PodcastModel
import asyncio
import os
from io import BytesIO

logger = logging.getLogger(__name__)

# ElevenLabs TTS Voices (common voices)
ELEVENLABS_VOICES = {
    "21m00Tcm4TlvDq8ikWAM": {"name": "Rachel", "style": "professional"},
    "EXAVITQu4vr4xnSDxMaL": {"name": "Chris", "style": "casual"},
    "MF3mGyEYCHltNiYpP3Lw": {"name": "Jessica", "style": "professional"},
    "TxGEqnHWrfWFTfGW9XjX": {"name": "Michael", "style": "educational"},
}

class PodcastService:
    """Handle podcast generation from transcripts"""
    
    def __init__(self):
        self.podcasts = {}  # In-memory storage
        self.elevenlabs_api_key = os.getenv("ELEVENLABS_API_KEY")
        self.elevenlabs_url = "https://api.elevenlabs.io/v1"
    
    async def generate_podcast(self, podcast_id: str, request: PodcastRequest) -> None:
        """
        Generate podcast with multi-speaker support
        
        Workflow:
        1. Generate podcast script from transcript using AI
        2. Split script by speaker
        3. Generate audio for each speaker using ElevenLabs TTS
        4. Mix audio tracks together
        5. Upload to blob storage
        6. Update database with podcast URL
        """
        try:
            logger.info(f"🎙️ Starting podcast generation: {podcast_id}")
            
            # Step 1: Generate script using AI
            script = await self._generate_script(
                request.transcript,
                request.speakers,
                request.title
            )
            logger.info(f"✅ Script generated for podcast {podcast_id}")
            
            # Step 2: Generate audio with TTS
            audio_bytes = await self._generate_audio(
                script=script,
                speakers=request.speakers,
                duration_minutes=request.duration_minutes
            )
            logger.info(f"✅ Audio generated for podcast {podcast_id}")
            
            # Step 3: Upload to blob
            audio_url = await self._upload_podcast(
                podcast_id=podcast_id,
                audio_bytes=audio_bytes
            )
            logger.info(f"✅ Podcast uploaded to blob: {audio_url}")
            
            # Step 4: Update storage
            podcast_model = PodcastModel(
                podcast_id=podcast_id,
                lecture_id=request.lecture_id,
                title=request.title,
                audio_url=audio_url,
                script=script,
                duration_minutes=request.duration_minutes,
                speakers_config={
                    "speakers": [
                        {
                            "name": s.name,
                            "voice_id": s.voice_id,
                            "style": s.style,
                            "description": s.description
                        }
                        for s in request.speakers
                    ],
                    "style": request.style
                },
                status="completed"
            )
            
            self.podcasts[podcast_id] = podcast_model.to_dict()
            logger.info(f"✅ Podcast generation completed: {podcast_id}")
            
        except Exception as e:
            logger.error(f"❌ Podcast generation error: {e}")
            self.podcasts[podcast_id] = {
                "podcast_id": podcast_id,
                "status": "failed",
                "error": str(e),
                "created_at": datetime.utcnow().isoformat()
            }
    
    async def _generate_script(
        self,
        transcript: str,
        speakers: list[PodcastSpeaker],
        title: str
    ) -> str:
        """Generate podcast script with speaker roles using AI"""
        try:
            speaker_names = " and ".join([s.name for s in speakers])
            
            prompt = PromptTemplates.PODCAST_SCRIPT.format(
                num_speakers=len(speakers),
                speaker_names=speaker_names,
                transcript=transcript,
                duration_minutes=15  # Default duration
            )
            
            script = get_ai_response(
                prompt=prompt,
                provider="openai",
                temperature=0.7,
                max_tokens=3000
            )
            
            if not script:
                # Fallback: simple script generation
                script = await self._fallback_script_generation(transcript, speakers, title)
            
            return script
        except Exception as e:
            logger.error(f"Script generation error: {e}")
            return await self._fallback_script_generation(transcript, speakers, title)
    
    async def _fallback_script_generation(
        self,
        transcript: str,
        speakers: list[PodcastSpeaker],
        title: str
    ) -> str:
        """Fallback script generation without AI"""
        script = f"# {title}\n\n"
        script += f"**Speakers:** {', '.join([s.name for s in speakers])}\n\n"
        script += "---\n\n"
        
        # Split transcript into chunks and assign to speakers
        lines = transcript.split('\n')
        for i, line in enumerate(lines[:10]):  # First 10 lines
            speaker = speakers[i % len(speakers)]
            script += f"[{speaker.name}]: {line}\n"
        
        script += "\n[...]More content continues[...]\n"
        return script
    
    async def _generate_audio(
        self,
        script: str,
        speakers: list[PodcastSpeaker],
        duration_minutes: int
    ) -> bytes:
        """
        Generate audio using ElevenLabs TTS
        
        Supports 1-4 speakers with custom voice_ids and styles
        """
        try:
            import requests
            from pydub import AudioSegment
            
            # Initialize combined audio
            combined = None
            
            # Parse script for speaker segments
            speaker_segments = self._parse_script_segments(script, speakers)
            
            logger.info(f"Generating TTS for {len(speaker_segments)} segments")
            
            for speaker_name, speaker_voice_id, text_segment in speaker_segments:
                if not text_segment.strip():
                    continue
                
                # Call ElevenLabs TTS API
                audio_data = await self._call_elevenlabs_tts(
                    text=text_segment,
                    voice_id=speaker_voice_id
                )
                
                if audio_data:
                    # Convert to AudioSegment
                    audio = AudioSegment.from_mp3(BytesIO(audio_data))
                    
                    if combined is None:
                        combined = audio
                    else:
                        combined += audio  # Concatenate audio
            
            if combined is None:
                # Fallback: generate silent audio
                logger.warning("No audio generated, returning fallback")
                return b"AUDIO_PLACEHOLDER"
            
            # Export to bytes
            output = BytesIO()
            combined.export(output, format="mp3", bitrate="128k")
            return output.getvalue()
        
        except ImportError:
            logger.warning("pydub not available, returning mock audio")
            return b"MOCK_AUDIO_DATA"
        except Exception as e:
            logger.error(f"Audio generation error: {e}")
            return b"MOCK_AUDIO_DATA"
    
    def _parse_script_segments(
        self,
        script: str,
        speakers: list[PodcastSpeaker]
    ) -> List[tuple]:
        """Parse script to extract speaker segments"""
        segments = []
        current_speaker = None
        current_text = ""
        
        for line in script.split('\n'):
            # Look for speaker markers like [Speaker Name]:
            for speaker in speakers:
                if f"[{speaker.name}]:" in line:
                    if current_speaker and current_text:
                        segments.append((current_speaker.name, current_speaker.voice_id, current_text))
                        current_text = ""
                    current_speaker = speaker
                    # Extract text after the speaker marker
                    line = line.split(':', 1)[1] if ':' in line else line
                    break
            
            if current_speaker:
                current_text += line + " "
        
        # Add final segment
        if current_speaker and current_text:
            segments.append((current_speaker.name, current_speaker.voice_id, current_text))
        
        return segments if segments else [
            (speakers[0].name, speakers[0].voice_id, script[:500])
        ]
    
    async def _call_elevenlabs_tts(
        self,
        text: str,
        voice_id: str
    ) -> Optional[bytes]:
        """Call ElevenLabs API for text-to-speech"""
        try:
            if not self.elevenlabs_api_key:
                logger.warning("ElevenLabs API key not configured")
                return None
            
            import requests
            
            url = f"{self.elevenlabs_url}/text-to-speech/{voice_id}"
            headers = {
                "xi-api-key": self.elevenlabs_api_key,
                "Content-Type": "application/json"
            }
            payload = {
                "text": text[:500],  # Limit text length
                "model_id": "eleven_monolingual_v1",
                "voice_settings": {
                    "stability": 0.5,
                    "similarity_boost": 0.75
                }
            }
            
            response = requests.post(url, json=payload, headers=headers, timeout=30)
            
            if response.status_code == 200:
                return response.content
            else:
                logger.error(f"ElevenLabs API error: {response.status_code}")
                return None
        
        except ImportError:
            logger.warning("requests library not available")
            return None
        except Exception as e:
            logger.error(f"ElevenLabs TTS error: {e}")
            return None
    
    async def _upload_podcast(self, podcast_id: str, audio_bytes: bytes) -> str:
        """Upload podcast audio to blob storage"""
        try:
            from azure.storage.blob import BlobServiceClient
            
            connection_string = os.getenv("AZURE_STORAGE_CONNECTION_STRING")
            if not connection_string:
                logger.warning("Azure Storage not configured")
                return f"https://storage.example.com/podcasts/{podcast_id}.mp3"
            
            blob_service = BlobServiceClient.from_connection_string(connection_string)
            container = blob_service.get_container_client("podcasts")
            
            blob_name = f"{podcast_id}.mp3"
            blob_service.get_blob_client(
                container="podcasts",
                blob=blob_name
            ).upload_blob(audio_bytes, overwrite=True)
            
            return f"https://{blob_service.account_name}.blob.core.windows.net/podcasts/{blob_name}"
        
        except ImportError:
            logger.warning("Azure Storage SDK not available")
            return f"https://storage.example.com/podcasts/{podcast_id}.mp3"
        except Exception as e:
            logger.error(f"Blob upload error: {e}")
            return f"https://storage.example.com/podcasts/{podcast_id}.mp3"
    
    async def get_podcast(self, podcast_id: str) -> Optional[PodcastResponse]:
        """Retrieve podcast details"""
        if podcast_id in self.podcasts:
            data = self.podcasts[podcast_id]
            return PodcastResponse(**data)
        return None
    
    async def get_podcasts_for_lecture(self, lecture_id: int) -> list[PodcastResponse]:
        """Get all podcasts for a lecture"""
        return [
            PodcastResponse(**data)
            for data in self.podcasts.values()
            if data.get("lecture_id") == lecture_id
        ]
