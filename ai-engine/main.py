"""
Uhambo AI Engine - Production-grade FastAPI service
Supports: Podcast generation, Vector search, Multi-model chat, Content transformations

Production features:
- Structured logging with request tracing
- Comprehensive error handling
- Security headers and CORS validation
- Rate limiting and input validation
- Health checks and readiness probes
"""

from fastapi import FastAPI, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from contextlib import asynccontextmanager
import logging
import os
from dotenv import load_dotenv

# Load environment variables first
load_dotenv()

# Import configuration and logging
from app.config import settings
from app.core.logging import setup_logging, get_logger
from app.core.middleware import (
    ErrorHandlingMiddleware,
    RequestLoggingMiddleware,
    SecurityHeadersMiddleware,
    RateLimitMiddleware,
    RequestContextMiddleware
)
from app.core.exceptions import ValidationError

# Setup logging before anything else
setup_logging(
    log_level=settings.log_level,
    json_format=(settings.log_format == "json")
)
logger = get_logger(__name__)

# Import routers
from app.api.podcasts import router as podcasts_router
from app.api.search import router as search_router
from app.api.chat import router as chat_router
from app.api.transformations import router as transformations_router
from app.api.grades import router as grades_router
from app.api.health import router as health_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifecycle - startup and shutdown events"""
    # Startup
    logger.info(
        "🚀 Uhambo AI Engine starting",
        extra={
            "environment": settings.environment,
            "debug": settings.debug,
            "version": settings.api_version
        }
    )
    
    try:
        # Initialize database connections
        from app.database import init_db
        await init_db()
        logger.info("✅ Database initialized successfully")
        
        # Initialize AI providers (validate API keys)
        logger.info("Validating AI provider configuration...")
        providers_status = {
            "openai": bool(settings.openai_api_key),
            "anthropic": bool(settings.anthropic_api_key),
            "google": bool(settings.google_api_key),
            "groq": bool(settings.groq_api_key)
        }
        logger.info(f"AI providers configured: {providers_status}")
        
    except Exception as e:
        logger.error(f"❌ Startup failed: {e}", exc_info=True)
        raise
    
    yield
    
    # Shutdown
    logger.info("🛑 Uhambo AI Engine shutting down...")
    try:
        # Close database connections
        from app.database import close_db
        await close_db()
        logger.info("✅ Database connections closed")
    except Exception as e:
        logger.error(f"Error during shutdown: {e}", exc_info=True)


# Create FastAPI app with production configuration
app = FastAPI(
    title=settings.api_title,
    description=settings.api_description,
    version=settings.api_version,
    docs_url="/api/docs" if not settings.is_production else None,
    redoc_url="/api/redoc" if not settings.is_production else None,
    openapi_url="/api/openapi.json" if not settings.is_production else None,
    lifespan=lifespan
)

# ==================== Middleware Registration ====================
# Order matters: these execute bottom-to-top on request, top-to-bottom on response

# 1. Request context (must be first to add request_id)
app.add_middleware(RequestContextMiddleware)

# 2. Rate limiting
if settings.rate_limit_enabled:
    app.add_middleware(
        RateLimitMiddleware,
        requests_per_minute=settings.rate_limit_requests_per_minute
    )

# 3. Security headers
app.add_middleware(SecurityHeadersMiddleware)

# 4. Request logging
app.add_middleware(RequestLoggingMiddleware)

# 5. CORS (configurable based on environment)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=[
        "Content-Type",
        "Authorization",
        "X-Request-ID",
        "X-API-Key",
        "X-Service-Token",
        "X-Delegated-User-Token",
        "API-Version"
    ],
    expose_headers=["X-Request-ID", "X-RateLimit-Remaining"],
    max_age=86400  # 24 hours
)

# 6. Error handling (must be last)
app.add_middleware(ErrorHandlingMiddleware)

# ==================== Exception Handlers ====================

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    """Handle Pydantic validation errors"""
    logger.warning(
        "Validation error",
        extra={
            "path": request.url.path,
            "errors": [{"loc": e["loc"], "msg": e["msg"]} for e in exc.errors()]
        }
    )
    
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": {
                "message": "Validation error",
                "code": "VALIDATION_ERROR",
                "details": {
                    "errors": [
                        {
                            "field": ".".join(str(x) for x in e["loc"]),
                            "message": e["msg"],
                            "type": e["type"]
                        }
                        for e in exc.errors()
                    ]
                }
            }
        }
    )


# ==================== Router Registration ====================
app.include_router(health_router, prefix="/api", tags=["health"])
app.include_router(podcasts_router, prefix="/api/podcasts", tags=["podcasts"])
app.include_router(search_router, prefix="/api/search", tags=["search"])
app.include_router(chat_router, prefix="/api/chat", tags=["chat"])
app.include_router(transformations_router, prefix="/api/transform", tags=["transformations"])
app.include_router(grades_router, prefix="/api", tags=["grades"])


# ==================== Root Endpoints ====================

@app.get("/", tags=["root"])
async def root():
    """API root endpoint with service information"""
    return {
        "service": "Uhambo AI Engine",
        "version": settings.api_version,
        "environment": settings.environment,
        "status": "operational",
        "features": [
            "🎙️  Podcast Generation (Multi-speaker TTS)",
            "🔍 Vector Search (Semantic + Full-text)",
            "💬 Multi-Model AI Chat",
            "🔧 Content Transformations"
        ],
        "documentation": "/api/docs" if not settings.is_production else "Not available in production"
    }


@app.get("/api/status", tags=["status"])
async def status_check():
    """Extended status check endpoint"""
    import time
    start = time.time()
    
    try:
        # Check database connectivity
        from app.database import get_db
        db = get_db()
        db_status = "healthy"
    except Exception as e:
        logger.error(f"Database check failed: {e}")
        db_status = "unhealthy"
    
    response_time = time.time() - start
    
    return {
        "service": "Uhambo AI Engine",
        "status": "healthy" if db_status == "healthy" else "degraded",
        "timestamp": time.time(),
        "response_time_ms": round(response_time * 1000, 2),
        "environment": settings.environment,
        "components": {
            "database": db_status,
            "api": "healthy"
        }
    }


# ==================== Production Server Configuration ====================

if __name__ == "__main__":
    import uvicorn
    
    # Production configuration
    uvicorn.run(
        "main:app",
        host=os.getenv("FASTAPI_HOST", "0.0.0.0"),
        port=int(os.getenv("FASTAPI_PORT", 8000)),
        reload=settings.is_development,
        log_config=None,  # Use our custom logging configuration
        access_log=False,  # Disable default access logs (we have middleware)
        workers=1 if settings.is_development else 4
    )
