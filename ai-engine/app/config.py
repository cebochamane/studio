"""
Production-grade configuration for Uhambo AI Engine
Uses Pydantic v2 with validation and environment variable management
"""

import logging
from pydantic_settings import BaseSettings
from pydantic import Field, ConfigDict, model_validator
from typing import Literal, List, Optional
import os
from app.core.security import SecretsManager


class Settings(BaseSettings):
    """Application settings with validation (Pydantic v2 style)

    Uses `model_config` + `model_validator` to avoid deprecated v1 validators.
    """
    model_config = ConfigDict(
        env_file=".env",
        case_sensitive=False,
        extra="allow",
    )

    # ==================== Server Configuration ====================
    environment: Literal["development", "staging", "production"] = Field(
        default="development",
        alias="ENV",
    )
    debug: bool = Field(default=False, description="Enable debug mode (development only)")
    api_version: str = "1.0.0"
    api_title: str = "Uhambo AI Engine"
    api_description: str = "Advanced AI features for Uhambo"

    # ==================== Security ====================
    # Provide a secure default via factory; allow override from env
    secret_key: str = Field(default_factory=SecretsManager.generate_secure_secret)
    allowed_origins: str = Field(
        default="http://localhost:3000,http://localhost:8080",
        description="Comma-separated list of allowed CORS origins",
    )
    api_key_enabled: bool = Field(default=False, description="Enable API key authentication")
    
    # ==================== Database Configuration ====================
    # Azure SQL Database
    azure_sql_connection_string: str = Field(
        default="",
        description="Azure SQL connection string"
    )
    sql_pool_size: int = Field(default=20, ge=5, le=100)
    sql_max_overflow: int = Field(default=10, ge=0, le=50)
    sql_echo: bool = Field(default=False)
    
    # SurrealDB
    surrealdb_url: str = Field(default="ws://localhost:8000")
    surrealdb_namespace: str = Field(default="uhambo")
    surrealdb_database: str = Field(default="studio")
    surrealdb_user: str = Field(default="", description="SurrealDB username (REQUIRED in production)")
    surrealdb_pass: str = Field(default="", description="SurrealDB password (REQUIRED in production)")
    
    # ==================== AI Provider Configuration ====================
    # OpenAI
    openai_api_key: str = Field(default="", description="OpenAI API key")
    openai_api_version: str = "2024-02-15-preview"
    openai_endpoint: Optional[str] = None
    openai_deployment: str = "gpt-4"
    openai_model: str = "gpt-4"
    openai_timeout: int = Field(default=30, ge=10, le=300)
    
    # Anthropic
    anthropic_api_key: str = Field(default="", description="Anthropic API key")
    anthropic_model: str = "claude-sonnet-4-6"
    
    # Google
    google_api_key: str = Field(default="", description="Google API key")
    google_model: str = "gemini-pro"
    
    # Groq
    groq_api_key: str = Field(default="", description="Groq API key")
    groq_model: str = "mixtral-8x7b-32768"
    
    # ==================== Audio & Podcast ====================
    elevenlabs_api_key: str = Field(default="", description="ElevenLabs API key")
    elevenlabs_url: str = "https://api.elevenlabs.io/v1"
    elevenlabs_timeout: int = Field(default=30, ge=10, le=300)
    default_tts_voice: str = "21m00Tcm4TlvDq8ikWAM"
    podcast_max_duration: int = Field(default=60, ge=5, le=300)
    podcast_container: str = "podcasts"
    
    # ==================== Storage ====================
    azure_storage_connection_string: str = Field(default="")
    azure_storage_account_name: str = Field(default="")
    azure_storage_account_key: str = Field(default="")
    
    # ==================== Search & Vector ====================
    embedding_model: str = "sentence-transformers/all-MiniLM-L6-v2"
    vector_search_top_k: int = Field(default=5, ge=1, le=100)
    vector_search_min_score: float = Field(default=0.5, ge=0.0, le=1.0)
    
    # ==================== Rate Limiting ====================
    rate_limit_enabled: bool = Field(default=True)
    rate_limit_requests_per_minute: int = Field(default=60, ge=1, le=10000)
    
    # ==================== Logging ====================
    log_level: Literal["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"] = "INFO"
    log_format: Literal["text", "json"] = "json"
    log_file: str = "logs/ai_engine.log"
    
    # ==================== Timeouts & Performance ====================
    default_timeout: int = Field(default=30, ge=10, le=300)
    upload_max_size: int = Field(default=104857600, ge=1048576)  # 100MB default
    
    # ==================== Service Tokens ====================
    ai_service_token: Optional[str] = Field(default=None, description="Shared service token for internal calls")
    
    @model_validator(mode="after")
    def final_validation(self):
        """Run cross-field validation after model creation to replace old v1 validators."""
        if self.debug and self.environment == "production":
            raise ValueError("Debug mode cannot be enabled in production")

        # In production, ensure secret key meets minimum requirements
        if self.environment == "production":
            if not self.secret_key or len(self.secret_key) < 32:
                raise ValueError("Secret key must be at least 32 characters in production")

            if not self.api_key_enabled:
                logging.warning(
                    "SECURITY: API key authentication (API_KEY_ENABLED) is disabled in production. "
                    "Set API_KEY_ENABLED=true and configure API_KEY to restrict access."
                )

            if not self.surrealdb_user or not self.surrealdb_pass:
                raise ValueError("SurrealDB credentials (SURREALDB_USER, SURREALDB_PASS) are required in production")

            if not self.azure_sql_connection_string:
                raise ValueError("AZURE_SQL_CONNECTION_STRING is required in production")

        return self
    
    @property
    def allowed_origins_list(self) -> List[str]:
        """Parse allowed origins as list"""
        if not self.allowed_origins:
            return ["*"] if self.environment == "development" else []
        return [o.strip() for o in self.allowed_origins.split(",")]
    
    @property
    def is_production(self) -> bool:
        """Check if running in production"""
        return self.environment == "production"
    
    @property
    def is_development(self) -> bool:
        """Check if running in development"""
        return self.environment == "development"
    
    # model_config replaces v1 `Config` class; do not define `Config` to avoid conflicts


def get_settings() -> Settings:
    """Get application settings instance"""
    return Settings()


# Create settings instance
settings = get_settings()
