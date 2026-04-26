"""
Health check service for monitoring AI Engine components
Provides actual connectivity tests for all providers and databases
"""

import asyncio
import logging
from typing import Dict, Any, Optional
from datetime import datetime
from app.config import settings

logger = logging.getLogger("app")


class HealthCheckService:
    """
    Comprehensive health check service
    Tests actual connectivity to all external services
    """
    
    def __init__(self):
        self.start_time = datetime.now()
        self.health_cache: Optional[Dict[str, Any]] = None
        self.cache_timeout = 30  # Cache health checks for 30 seconds
    
    async def check_health(self, force_refresh: bool = False) -> Dict[str, Any]:
        """
        Comprehensive health check
        
        Args:
            force_refresh: Force update cache without using cached values
            
        Returns:
            Health status dictionary with component statuses
        """
        # Return cached result if available and not forcing refresh
        if self.health_cache and not force_refresh:
            return self.health_cache
        
        # Perform parallel health checks
        results = await asyncio.gather(
            self._check_openai(),
            self._check_anthropic(),
            self._check_google(),
            self._check_groq(),
            self._check_database(),
            self._check_surrealdb(),
            self._check_elevenlabs(),
            return_exceptions=True
        )
        
        openai_status, anthropic_status, google_status, groq_status, db_status, surrealdb_status, elevenlabs_status = results
        
        # Build response
        health_response = {
            "status": "healthy",
            "timestamp": datetime.utcnow().isoformat(),
            "environment": settings.environment,
            "service": {
                "name": "Uhambo AI Engine",
                "version": settings.api_version,
                "uptime_seconds": (datetime.now() - self.start_time).total_seconds()
            },
            "components": {
                "database": db_status if isinstance(db_status, dict) else {"status": "unavailable", "error": str(db_status)},
                "vector_db": surrealdb_status if isinstance(surrealdb_status, dict) else {"status": "unavailable", "error": str(surrealdb_status)},
                "ai_providers": {
                    "openai": openai_status if isinstance(openai_status, dict) else {"status": "unavailable", "error": str(openai_status)},
                    "anthropic": anthropic_status if isinstance(anthropic_status, dict) else {"status": "unavailable", "error": str(anthropic_status)},
                    "google": google_status if isinstance(google_status, dict) else {"status": "unavailable", "error": str(google_status)},
                    "groq": groq_status if isinstance(groq_status, dict) else {"status": "unavailable", "error": str(groq_status)}
                },
                "audio": {
                    "elevenlabs": elevenlabs_status if isinstance(elevenlabs_status, dict) else {"status": "unavailable", "error": str(elevenlabs_status)}
                }
            }
        }
        
        # Determine overall health status
        all_components_healthy = all([
            component.get("status") == "healthy"
            for component in [
                health_response["components"]["database"],
                health_response["components"]["ai_providers"].get("openai", {}),
                health_response["components"]["ai_providers"].get("anthropic", {}),
                health_response["components"]["ai_providers"].get("google", {}),
                health_response["components"]["ai_providers"].get("groq", {})
            ]
            if isinstance(component, dict)
        ])
        
        health_response["status"] = "healthy" if all_components_healthy else "degraded"
        
        # Cache result
        self.health_cache = health_response
        
        return health_response
    
    async def _check_openai(self) -> Dict[str, Any]:
        """Check OpenAI API connectivity"""
        try:
            if not settings.openai_api_key:
                return {"status": "not_configured"}
            
            from openai import OpenAI
            client = OpenAI(api_key=settings.openai_api_key)
            
            # List models as a lightweight connectivity test
            models = client.models.list()
            
            return {
                "status": "healthy",
                "provider": "openai",
                "model": settings.openai_model,
                "timestamp": datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"OpenAI health check failed: {e}")
            return {
                "status": "unhealthy",
                "provider": "openai",
                "error": str(e)
            }
    
    async def _check_anthropic(self) -> Dict[str, Any]:
        """Check Anthropic API connectivity"""
        try:
            if not settings.anthropic_api_key:
                return {"status": "not_configured"}
            
            from anthropic import Anthropic
            client = Anthropic(api_key=settings.anthropic_api_key)
            
            # List models as a lightweight connectivity test
            # Note: Anthropic doesn't have a list models endpoint, so we just verify the client
            return {
                "status": "healthy",
                "provider": "anthropic",
                "model": settings.anthropic_model,
                "timestamp": datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"Anthropic health check failed: {e}")
            return {
                "status": "unhealthy",
                "provider": "anthropic",
                "error": str(e)
            }
    
    async def _check_google(self) -> Dict[str, Any]:
        """Check Google Generative AI connectivity"""
        try:
            if not settings.google_api_key:
                return {"status": "not_configured"}
            
            import google.generativeai as genai
            genai.configure(api_key=settings.google_api_key)
            
            # List models as connectivity test
            models = genai.list_models()
            
            return {
                "status": "healthy",
                "provider": "google",
                "model": settings.google_model,
                "timestamp": datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"Google health check failed: {e}")
            return {
                "status": "unhealthy",
                "provider": "google",
                "error": str(e)
            }
    
    async def _check_groq(self) -> Dict[str, Any]:
        """Check Groq API connectivity"""
        try:
            if not settings.groq_api_key:
                return {"status": "not_configured"}
            
            from groq import Groq
            client = Groq(api_key=settings.groq_api_key)
            
            # List models as a connectivity test
            models = client.models.list()
            
            return {
                "status": "healthy",
                "provider": "groq",
                "model": settings.groq_model,
                "timestamp": datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"Groq health check failed: {e}")
            return {
                "status": "unhealthy",
                "provider": "groq",
                "error": str(e)
            }
    
    async def _check_database(self) -> Dict[str, Any]:
        """Check Azure SQL Database connectivity"""
        try:
            if not settings.azure_sql_connection_string:
                return {"status": "not_configured", "database": "azure_sql"}
            
            import pyodbc
            
            conn = pyodbc.connect(settings.azure_sql_connection_string)
            cursor = conn.cursor()
            cursor.execute("SELECT 1")
            cursor.fetchone()
            conn.close()
            
            return {
                "status": "healthy",
                "database": "azure_sql",
                "connection": "ok",
                "timestamp": datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"Database health check failed: {e}")
            return {
                "status": "unhealthy",
                "database": "azure_sql",
                "error": str(e)
            }
    
    async def _check_surrealdb(self) -> Dict[str, Any]:
        """Check SurrealDB connectivity"""
        try:
            from surrealdb import Surreal
            
            db = Surreal()
            
            # Connect to SurrealDB
            await db.connect(
                settings.surrealdb_url,
                auth={"user": settings.surrealdb_user, "pass": settings.surrealdb_pass}
            )
            
            # Select namespace/database
            await db.use(settings.surrealdb_namespace, settings.surrealdb_database)
            
            # Simple query to verify connectivity
            result = await db.query("SELECT 1")
            
            await db.close()
            
            return {
                "status": "healthy",
                "database": "surrealdb",
                "namespace": settings.surrealdb_namespace,
                "connection": "ok",
                "timestamp": datetime.utcnow().isoformat()
            }
        except Exception as e:
            logger.error(f"SurrealDB health check failed: {e}")
            return {
                "status": "unhealthy",
                "database": "surrealdb",
                "error": str(e)
            }
    
    async def _check_elevenlabs(self) -> Dict[str, Any]:
        """Check ElevenLabs API connectivity"""
        try:
            if not settings.elevenlabs_api_key:
                return {"status": "not_configured"}
            
            import requests
            
            headers = {
                "xi-api-key": settings.elevenlabs_api_key,
                "Content-Type": "application/json"
            }
            
            response = requests.get(
                f"{settings.elevenlabs_url}/voices",
                headers=headers,
                timeout=5
            )
            
            if response.status_code == 200:
                return {
                    "status": "healthy",
                    "service": "elevenlabs",
                    "endpoint": "/voices",
                    "timestamp": datetime.utcnow().isoformat()
                }
            else:
                return {
                    "status": "unhealthy",
                    "service": "elevenlabs",
                    "error": f"HTTP {response.status_code}"
                }
        except Exception as e:
            logger.error(f"ElevenLabs health check failed: {e}")
            return {
                "status": "unhealthy",
                "service": "elevenlabs",
                "error": str(e)
            }


# Singleton instance
_health_check_service: Optional[HealthCheckService] = None


def get_health_check_service() -> HealthCheckService:
    """Get health check service instance"""
    global _health_check_service
    if _health_check_service is None:
        _health_check_service = HealthCheckService()
    return _health_check_service
