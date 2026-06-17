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
    """Sliding-window rate limiter with bounded memory.

    Uses a fixed-size sliding window counter per client IP.
    - Bounded memory: caps the number of tracked IPs (oldest evicted first).
    - Periodic full cleanup to prevent stale entries.
    - For multi-worker/multi-instance production deployments, replace with
      a Redis-backed store (see REDIS_RATE_LIMITER_TODO).
    """

    MAX_TRACKED_IPS = 10_000  # Cap to prevent unbounded memory growth
    CLEANUP_INTERVAL_SECONDS = 120  # Full cleanup every 2 minutes
    WINDOW_SECONDS = 60

    def __init__(self, app: ASGIApp, requests_per_minute: int = 60):
        super().__init__(app)
        self.requests_per_minute = requests_per_minute
        # client_ip -> list of timestamps within the window
        self._windows: dict[str, list[float]] = {}
        self._last_cleanup = time.time()

    def _cleanup_expired(self, now: float) -> None:
        """Remove all expired entries across all IPs."""
        cutoff = now - self.WINDOW_SECONDS
        expired_ips = []
        for ip, timestamps in self._windows.items():
            # Prune old timestamps
            self._windows[ip] = [t for t in timestamps if t > cutoff]
            if not self._windows[ip]:
                expired_ips.append(ip)
        for ip in expired_ips:
            del self._windows[ip]

    def _enforce_max_ips(self) -> None:
        """Evict oldest IPs if we exceed the cap."""
        if len(self._windows) > self.MAX_TRACKED_IPS:
            # Remove the IPs with the oldest last-request time
            sorted_ips = sorted(
                self._windows.items(),
                key=lambda item: item[1][-1] if item[1] else 0,
            )
            # Keep only the most recent MAX_TRACKED_IPS
            to_remove = sorted_ips[: len(sorted_ips) - self.MAX_TRACKED_IPS]
            for ip, _ in to_remove:
                del self._windows[ip]

    async def dispatch(self, request: Request, call_next: Callable) -> Response:
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()

        # Periodic full cleanup
        if now - self._last_cleanup > self.CLEANUP_INTERVAL_SECONDS:
            self._cleanup_expired(now)
            self._last_cleanup = now

        # Get or create window for this IP
        if client_ip not in self._windows:
            self._windows[client_ip] = []

        window = self._windows[client_ip]

        # Prune timestamps outside the sliding window
        cutoff = now - self.WINDOW_SECONDS
        self._windows[client_ip] = [t for t in window if t > cutoff]
        window = self._windows[client_ip]

        # Check rate limit
        if len(window) >= self.requests_per_minute:
            logger.warning(
                "Rate limit exceeded",
                extra={
                    "client_ip": client_ip,
                    "path": request.url.path,
                    "requests_count": len(window),
                },
            )
            # Compute approximate reset time
            oldest_in_window = window[0] if window else now
            reset_after = int(self.WINDOW_SECONDS - (now - oldest_in_window))

            return JSONResponse(
                status_code=429,
                content={
                    "error": {
                        "message": "Rate limit exceeded",
                        "code": "RATE_LIMIT_EXCEEDED",
                        "details": {"reset_after": max(1, reset_after)},
                    }
                },
            )

        # Record this request
        self._windows[client_ip].append(now)

        # Enforce memory cap
        self._enforce_max_ips()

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
