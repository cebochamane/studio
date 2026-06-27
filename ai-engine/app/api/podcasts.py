"""Podcast generation router"""

from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from fastapi.responses import JSONResponse
from app.models import PodcastRequest, PodcastResponse
from app.services.podcast_service import PodcastService
from app.core.auth import get_authenticated_user_id
from datetime import datetime
import logging
import uuid

router = APIRouter()
logger = logging.getLogger(__name__)
podcast_service = PodcastService()


@router.post("/generate", status_code=202)
async def generate_podcast(
    request: PodcastRequest,
    background_tasks: BackgroundTasks,
    user_id: str = Depends(get_authenticated_user_id),
):
    """
    Queue a podcast for generation.

    Returns 202 Accepted immediately with a podcast_id. Poll
    GET /api/podcasts/status/{podcast_id} for completion status
    and the final audio_url.
    """
    try:
        podcast_id = str(uuid.uuid4())

        background_tasks.add_task(
            podcast_service.generate_podcast,
            podcast_id=podcast_id,
            request=request,
        )

        logger.info(f"Podcast generation queued: {podcast_id}")

        return JSONResponse(
            status_code=202,
            content={
                "success": True,
                "data": {
                    "podcast_id": podcast_id,
                    "status": "queued",
                    "message": "Podcast generation started. Poll /api/podcasts/status/{podcast_id} for progress.",
                },
            },
        )
    except Exception as e:
        logger.error(f"Failed to queue podcast generation: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status/{podcast_id}")
async def get_podcast_status(
    podcast_id: str,
    user_id: str = Depends(get_authenticated_user_id),
):
    """
    Poll the status of a podcast generation job.

    Returns status (queued | processing | completed | failed) and,
    once completed, the audio_url.
    """
    try:
        podcast = await podcast_service.get_podcast(podcast_id)
        if not podcast:
            raise HTTPException(status_code=404, detail="Podcast not found")

        return {
            "success": True,
            "data": {
                "podcast_id": podcast_id,
                "status": getattr(podcast, "status", "unknown"),
                "audio_url": getattr(podcast, "audio_url", ""),
                "title": getattr(podcast, "title", ""),
                "duration_minutes": getattr(podcast, "duration_minutes", 0),
                "error": getattr(podcast, "error", None),
            },
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving podcast status: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{podcast_id}", response_model=PodcastResponse)
async def get_podcast(
    podcast_id: str,
    user_id: str = Depends(get_authenticated_user_id),
):
    """Get full podcast details"""
    try:
        podcast = await podcast_service.get_podcast(podcast_id)
        if not podcast:
            raise HTTPException(status_code=404, detail="Podcast not found")
        return podcast
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error retrieving podcast: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/lecture/{lecture_id}")
async def get_lecture_podcasts(
    lecture_id: int,
    user_id: str = Depends(get_authenticated_user_id),
):
    """Get all podcasts for a lecture"""
    try:
        podcasts = await podcast_service.get_podcasts_for_lecture(lecture_id)
        return {"lecture_id": lecture_id, "podcasts": podcasts}
    except Exception as e:
        logger.error(f"Error retrieving podcasts for lecture {lecture_id}: {e}")
        raise HTTPException(status_code=500, detail=str(e))
