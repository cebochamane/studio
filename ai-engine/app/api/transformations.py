"""Content transformation router"""

from fastapi import APIRouter, HTTPException
from app.models import TransformationRequest, TransformationResponse
from app.services.transform_service import TransformService
from datetime import datetime
import logging

router = APIRouter()
logger = logging.getLogger(__name__)
transform_service = TransformService()

@router.post("/", response_model=TransformationResponse)
async def transform_content(request: TransformationRequest):
    """
    Transform lecture content into different formats
    
    Available transformations:
    - **summary**: Concise lecture summary
    - **quiz**: Multiple choice quiz questions
    - **flashcards**: Study flashcards
    - **key_concepts**: Extract key concepts
    - **timeline**: Create timeline of events
    """
    try:
        result = await transform_service.transform_content(
            lecture_id=request.lecture_id,
            transcript=request.transcript,
            transformation_type=request.transformation_type,
            ai_provider=request.ai_provider
        )
        
        logger.info(f"🔧 Content transformed: {request.transformation_type}")
        
        return TransformationResponse(
            lecture_id=request.lecture_id,
            transformation_type=request.transformation_type,
            result=result,
            timestamp=datetime.utcnow()
        )
    except Exception as e:
        logger.error(f"❌ Transformation failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/lecture/{lecture_id}")
async def get_lecture_transformations(lecture_id: int):
    """Get all transformations for a lecture"""
    try:
        transformations = await transform_service.get_transformations(lecture_id)
        return {"lecture_id": lecture_id, "transformations": transformations}
    except Exception as e:
        logger.error(f"Error retrieving transformations: {e}")
        raise HTTPException(status_code=500, detail=str(e))
