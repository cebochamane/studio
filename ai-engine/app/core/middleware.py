"""
Middleware for error handling, request validation, and observability
"""

from fastapi import Request, Response
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.types import ASGIApp
import time
import logging
import uuid
from typing import Callable
from app.core.exceptions import UhamboException
from app.core.security import SecretsManager

logger = logging.getLogger("app")


class ErrorHandlingMiddleware(BaseHTTPMiddleware):
    """Handle exceptions and format error responses"""
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        request_id = str(uuid.uuid4())
        request.state.request_id = request_id
        
        try:
            response = await call_next(request)
            return response
        
        except UhamboException as exc:
            logger.error(
                f"Uhambo exception: {exc.error_code}",
                extra={
                    "request_id": request_id,
                    "error_code": exc.error_code,
                    "status_code": exc.status_code,
                    "path": request.url.path,
                    "method": request.method
                }
            )
            
            return JSONResponse(
                status_code=exc.status_code,
                content={
                    "error": {
                        "message": exc.message,
                        "code": exc.error_code,
                        "request_id": request_id,
                        "details": exc.details
                    }
                }
            )
        
        except Exception as exc:
            logger.error(
                f"Unexpected error: {str(exc)}",
                extra={
                    "request_id": request_id,
                    "path": request.url.path,
                    "method": request.method,
                    "error_type": type(exc).__name__
                },
                exc_info=True
            )
            
            # Return generic error message in production
            return JSONResponse(
                status_code=500,
                content={
                    "error": {
                        "message": "Internal server error",
                        "code": "INTERNAL_ERROR",
                        "request_id": request_id,
                        "details": {}
                    }
                }
            )


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """Log HTTP requests and responses"""
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        request_id = getattr(request.state, 'request_id', str(uuid.uuid4()))
        
        # Log request
        logger.info(
            f"Incoming {request.method} request",
            extra={
                "request_id": request_id,
                "path": request.url.path,
                "method": request.method,
                "client_ip": request.client.host if request.client else "unknown",
                "query_params": dict(request.query_params)
            }
        )
        
        start_time = time.time()
        response = await call_next(request)
        duration = time.time() - start_time
        
        # Log response
        logger.info(
            f"Outgoing {response.status_code} response",
            extra={
                "request_id": request_id,
                "path": request.url.path,
                "method": request.method,
                "status_code": response.status_code,
                "duration_ms": round(duration * 1000, 2)
            }
        )
        
        # Add request ID to response headers
        response.headers["X-Request-ID"] = request_id
        
        return response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Add security headers to responses"""
    
    SECURITY_HEADERS = {
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "X-XSS-Protection": "1; mode=block",
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
        "Content-Security-Policy": "default-src 'self'",
        "Referrer-Policy": "strict-origin-when-cross-origin"
    }
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        response = await call_next(request)
        
        # Add security headers
        for header, value in self.SECURITY_HEADERS.items():
            response.headers[header] = value
        
        return response


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Simple in-memory rate limiting (use Redis in production)"""
    
    def __init__(self, app: ASGIApp, requests_per_minute: int = 60):
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        self.request_history = {}  # client_ip -> [timestamps]
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        client_ip = request.client.host if request.client else "unknown"
        current_time = time.time()
        
        # Initialize client history
        if client_ip not in self.request_history:
            self.request_history[client_ip] = []
        
        # Remove old requests (older than 1 minute)
        self.request_history[client_ip] = [
            req_time for req_time in self.request_history[client_ip]
            if current_time - req_time < 60
        ]
        
        # Check rate limit
        if len(self.request_history[client_ip]) >= self.requests_per_minute:
            logger.warning(
                "Rate limit exceeded",
                extra={
                    "client_ip": client_ip,
                    "path": request.url.path,
                    "requests_count": len(self.request_history[client_ip])
                }
            )
            
            return JSONResponse(
                status_code=429,
                content={
                    "error": {
                        "message": "Rate limit exceeded",
                        "code": "RATE_LIMIT_EXCEEDED",
                        "details": {"reset_after": 60}
                    }
                }
            )
        
        # Add current request to history
        self.request_history[client_ip].append(current_time)
        
        return await call_next(request)


class RequestContextMiddleware(BaseHTTPMiddleware):
    """Add request context to all requests"""
    
    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        # Generate request ID if not already present
        request_id = request.headers.get("X-Request-ID", str(uuid.uuid4()))
        request.state.request_id = request_id
        
        # Add user agent to context
        request.state.user_agent = request.headers.get("user-agent", "unknown")
        
        # Add API version to context
        request.state.api_version = request.headers.get("API-Version", "1.0")
        
        response = await call_next(request)
        return response
