"""
Health check router with actual connectivity verification
"""

import logging
from fastapi import APIRouter, status
from fastapi.responses import JSONResponse
from app.core.health_check import HealthCheckService
from functools import lru_cache

router = APIRouter()
logger = logging.getLogger(__name__)


@lru_cache()
def get_health_check_service() -> HealthCheckService:
    return HealthCheckService()


@router.get("/health", status_code=status.HTTP_200_OK)
async def health_check():
    """
    Quick health check endpoint for Kubernetes liveness probes
    Returns 200 if service is running and can connect to database
    """
    try:
        health_service = get_health_check_service()
        health_data = await health_service.check_health()
        
        # Return degraded with 200 if some components are down
        # Return 503 if critical components (database) are down
        if health_data.get("components", {}).get("database", {}).get("status") != "healthy":
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content=health_data
            )
        
        return JSONResponse(status_code=status.HTTP_200_OK, content=health_data)
    
    except Exception as e:
        logger.error(f"Health check failed: {e}", exc_info=True)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={
                "status": "unhealthy",
                "error": str(e),
                "timestamp": __import__("datetime").datetime.utcnow().isoformat()
            }
        )


@router.get("/health/live", status_code=status.HTTP_200_OK)
async def liveness_probe():
    """
    Kubernetes liveness probe - very quick check
    Just verify the service is running
    """
    return {"status": "alive", "timestamp": __import__("datetime").datetime.utcnow().isoformat()}


@router.get("/health/ready", status_code=status.HTTP_200_OK)
async def readiness_probe():
    """
    Kubernetes readiness probe
    Check if service is ready to handle requests (database must be accessible)
    """
    try:
        health_service = get_health_check_service()
        health_data = await health_service.check_health()
        
        # Service is ready only if database is healthy
        db_status = health_data.get("components", {}).get("database", {}).get("status")
        
        if db_status == "healthy":
            return JSONResponse(
                status_code=status.HTTP_200_OK,
                content={"status": "ready", "timestamp": __import__("datetime").datetime.utcnow().isoformat()}
            )
        else:
            return JSONResponse(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                content={"status": "not_ready", "reason": "database_unavailable"}
            )
    
    except Exception as e:
        logger.error(f"Readiness probe failed: {e}")
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "not_ready", "reason": str(e)}
        )


@router.get("/health/detailed", status_code=status.HTTP_200_OK)
async def detailed_health_check():
    """
    Detailed health check with full component status
    For monitoring dashboards and debugging
    Bypasses cache to get fresh results
    """
    try:
        health_service = get_health_check_service()
        health_data = await health_service.check_health(force_refresh=True)
        return JSONResponse(status_code=status.HTTP_200_OK, content=health_data)
    
    except Exception as e:
        logger.error(f"Detailed health check failed: {e}", exc_info=True)
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "unhealthy", "error": str(e)}
        )
