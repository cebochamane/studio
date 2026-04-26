"""Podcast generation router"""

from fastapi import APIRouter, HTTPException, BackgroundTasks
from app.models import PodcastRequest, PodcastResponse
from app.services.podcast_service import PodcastService
from datetime import datetime
import logging
import uuid

router = APIRouter()
logger = logging.getLogger(__name__)
podcast_service = PodcastService()

@router.post("/generate", response_model=PodcastResponse)
async def generate_podcast(request: PodcastRequest, background_tasks: BackgroundTasks):
    """
    Generate a podcast from lecture transcript
    
    Returns immediately with podcast_id, processes in background
    """
    try:
        podcast_id = str(uuid.uuid4())
        
        # Queue background task for generation
        background_tasks.add_task(
            podcast_service.generate_podcast,
            podcast_id=podcast_id,
            request=request
        )
        
        logger.info(f"📻 Podcast generation queued: {podcast_id}")
        
        return PodcastResponse(
            podcast_id=podcast_id,
            lecture_id=request.lecture_id,
            title=request.title,
            audio_url="",  # Will be updated after generation
            script="",
            duration_minutes=0,
            created_at=datetime.utcnow()
        )
    except Exception as e:
        logger.error(f"❌ Podcast generation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{podcast_id}", response_model=PodcastResponse)
async def get_podcast(podcast_id: str):
    """Get podcast details and status"""
    try:
        podcast = await podcast_service.get_podcast(podcast_id)
        if not podcast:
            raise HTTPException(status_code=404, detail="Podcast not found")
        return podcast
    except Exception as e:
        logger.error(f"Error retrieving podcast: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/lecture/{lecture_id}")
async def get_lecture_podcasts(lecture_id: int):
    """Get all podcasts for a lecture"""
    try:
        podcasts = await podcast_service.get_podcasts_for_lecture(lecture_id)
        return {"lecture_id": lecture_id, "podcasts": podcasts}
    except Exception as e:
        logger.error(f"Error retrieving podcasts: {e}")
        raise HTTPException(status_code=500, detail=str(e))
