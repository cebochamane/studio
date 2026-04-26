"""Vector search router"""

from fastapi import APIRouter, HTTPException
from app.models import SearchRequest, SearchResponse
from app.services.search_service import SearchService
import logging

router = APIRouter()
logger = logging.getLogger(__name__)
search_service = SearchService()

@router.post("/query", response_model=SearchResponse)
async def search_lectures(request: SearchRequest):
    """
    Search across lectures using vector search or full-text search
    
    - **query**: Search term or question
    - **search_type**: "vector" (semantic), "full-text", or "hybrid"
    - **top_k**: Number of results to return (default: 5)
    """
    try:
        if request.search_type == "vector":
            results = await search_service.vector_search(
                query=request.query,
                user_id=request.user_id,
                top_k=request.top_k
            )
        elif request.search_type == "full-text":
            results = await search_service.full_text_search(
                query=request.query,
                top_k=request.top_k
            )
        else:  # hybrid
            results = await search_service.hybrid_search(
                query=request.query,
                user_id=request.user_id,
                top_k=request.top_k
            )
        
        logger.info(f"🔍 Search completed: {request.query} ({len(results)} results)")
        
        return SearchResponse(
            query=request.query,
            results=results,
            total=len(results)
        )
    except Exception as e:
        logger.error(f"❌ Search failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/trending")
async def get_trending_topics(user_id: str, limit: int = 10):
    """Get trending topics from user's lectures"""
    try:
        topics = await search_service.get_trending_topics(user_id, limit)
        return {"trending_topics": topics}
    except Exception as e:
        logger.error(f"Error fetching trending topics: {e}")
        raise HTTPException(status_code=500, detail=str(e))
