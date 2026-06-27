"""Pydantic models for Uhambo AI Engine"""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

# ============= Podcast Models =============
class PodcastSpeaker(BaseModel):
    """Podcast speaker profile"""
    name: str
    voice_id: str = "nova"
    style: str = "conversational"  # conversational, professional, casual
    description: Optional[str] = None

class PodcastRequest(BaseModel):
    """Request to generate a podcast"""
    lecture_id: int
    title: str
    transcript: str
    speakers: List[PodcastSpeaker] = Field(default_factory=lambda: [
        PodcastSpeaker(name="Host", voice_id="nova"),
        PodcastSpeaker(name="Guest", voice_id="onyx")
    ])
    duration_minutes: Optional[int] = None
    style: str = "educational"  # educational, casual, interview

class PodcastResponse(BaseModel):
    """Response from podcast generation"""
    podcast_id: str
    lecture_id: int
    title: str
    audio_url: str
    script: str
    duration_minutes: float
    created_at: datetime
    status: str = "queued"  # queued | processing | completed | failed
    error: Optional[str] = None

# ============= Search Models =============
class SearchRequest(BaseModel):
    """Full-text or vector search request"""
    query: str
    user_id: str
    search_type: str = "vector"  # vector, full-text, hybrid
    top_k: int = 5

class SearchResult(BaseModel):
    """Search result item"""
    lecture_id: int
    title: str
    excerpt: str
    score: float
    timestamp: Optional[str] = None

class SearchResponse(BaseModel):
    """Search response"""
    query: str
    results: List[SearchResult]
    total: int

# ============= Chat Models =============
class Message(BaseModel):
    """Chat message"""
    role: str  # user, assistant
    content: str
    timestamp: Optional[datetime] = None

class ChatRequest(BaseModel):
    """Chat request with context"""
    user_id: str
    lecture_id: Optional[int] = None
    message: str
    conversation_id: Optional[str] = None
    ai_provider: str = "openai"  # openai, anthropic, google, groq
    temperature: float = 0.7
    context_lectures: Optional[List[int]] = None

class ChatResponse(BaseModel):
    """Chat response"""
    conversation_id: str
    message: str
    sources: List[SearchResult] = []
    timestamp: datetime

# ============= Transformation Models =============
class TransformationRequest(BaseModel):
    """Content transformation request"""
    lecture_id: int
    transcript: str
    transformation_type: str  # summary, quiz, flashcards, key_concepts, timeline
    ai_provider: str = "openai"

class TransformationResponse(BaseModel):
    """Transformation response"""
    lecture_id: int
    transformation_type: str
    result: dict
    timestamp: datetime

# ============= Health Models =============
class HealthStatus(BaseModel):
    """Service health status"""
    status: str
    database: str
    ai_providers: dict
    timestamp: datetime
