"""
Security utilities for Uhambo AI Engine
Handles secrets management, validation, and sanitization
"""

import os
import secrets
import re
from typing import Optional, List
from urllib.parse import urlparse
from app.core.exceptions import ConfigurationError, ValidationError


class SecretsManager:
    """Manage sensitive configuration values"""
    
    SENSITIVE_KEYS = {
        'API_KEY', 'SECRET', 'PASSWORD', 'TOKEN', 'CREDENTIAL',
        'OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GOOGLE_API_KEY', 'GROQ_API_KEY',
        'ELEVENLABS_API_KEY', 'AZURE_STORAGE_CONNECTION_STRING',
        'AZURE_SQL_CONNECTION_STRING', 'DATABASE_PASSWORD'
    }
    
    @staticmethod
    def mask_secret(value: str, visible_chars: int = 4) -> str:
        """Mask sensitive value for logging"""
        if not value or len(value) <= visible_chars:
            return "*" * 8
        
        return f"{value[:visible_chars]}...{value[-visible_chars:]}"
    
    @staticmethod
    def get_secret(key: str, required: bool = False, default: Optional[str] = None) -> str:
        """
        Get secret from environment with validation
        
        Args:
            key: Environment variable name
            required: Whether secret is required
            default: Default value if not found
            
        Returns:
            Secret value
            
        Raises:
            ConfigurationError: If required secret is missing
        """
        value = os.getenv(key, default)
        
        if not value:
            if required:
                raise ConfigurationError(
                    f"Required secret not configured: {key}",
                    details={"key": key}
                )
            return ""
        
        return value.strip()
    
    @staticmethod
    def validate_secret_strength(secret: str, min_length: int = 32) -> bool:
        """Validate that secret meets minimum strength requirements"""
        if len(secret) < min_length:
            return False
        
        # Check for mix of character types
        has_lower = any(c.islower() for c in secret)
        has_upper = any(c.isupper() for c in secret)
        has_digit = any(c.isdigit() for c in secret)
        has_special = any(c in "!@#$%^&*()_+-=[]{}|;:,.<>?" for c in secret)
        
        return has_lower and has_upper and has_digit and has_special
    
    @staticmethod
    def generate_secure_secret(length: int = 32) -> str:
        """Generate a cryptographically secure random secret"""
        return secrets.token_urlsafe(length)


class InputValidator:
    """Validate and sanitize user input"""
    
    @staticmethod
    def validate_url(url: str) -> bool:
        """Validate URL format"""
        try:
            result = urlparse(url)
            return all([result.scheme, result.netloc])
        except Exception:
            return False
    
    @staticmethod
    def validate_email(email: str) -> bool:
        """Validate email format"""
        pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        return re.match(pattern, email) is not None
    
    @staticmethod
    def validate_uuid(value: str) -> bool:
        """Validate UUID format"""
        pattern = r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
        return re.match(pattern, value, re.IGNORECASE) is not None
    
    @staticmethod
    def validate_length(value: str, min_length: int = 1, max_length: int = 1000) -> bool:
        """Validate string length"""
        if not isinstance(value, str):
            return False
        return min_length <= len(value) <= max_length
    
    @staticmethod
    def sanitize_string(value: str, max_length: int = 1000) -> str:
        """Sanitize string input"""
        if not isinstance(value, str):
            return ""
        
        # Remove null bytes
        value = value.replace('\x00', '')
        
        # Limit length
        value = value[:max_length]
        
        # Remove control characters
        value = ''.join(c for c in value if ord(c) >= 32 or c in '\n\r\t')
        
        return value.strip()
    
    @staticmethod
    def validate_api_key(api_key: str) -> bool:
        """Validate API key format (basic check)"""
        if not api_key or len(api_key) < 10:
            return False
        
        # Should be alphanumeric with possible hyphens
        pattern = r'^[a-zA-Z0-9\-_]+$'
        return re.match(pattern, api_key) is not None
    
    @staticmethod
    def validate_batch(items: List[str], max_items: int = 100, max_item_length: int = 1000) -> bool:
        """Validate batch of items"""
        if not isinstance(items, list):
            return False
        
        if len(items) > max_items:
            return False
        
        for item in items:
            if not isinstance(item, str) or len(item) > max_item_length:
                return False
        
        return True


class CORSValidator:
    """Validate CORS origins and settings"""
    
    SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}
    SENSITIVE_HEADERS = {
        "Authorization", "Cookie", "X-API-Key",
        "X-Auth-Token", "X-CSRF-Token"
    }
    
    @staticmethod
    def validate_origin(origin: str, allowed_origins: List[str]) -> bool:
        """Validate CORS origin"""
        if not origin:
            return False
        
        # Check if origin is in allowed list
        if origin in allowed_origins:
            return True
        
        # Check for wildcard (only in development)
        if "*" in allowed_origins:
            import os
            return os.getenv("ENV") != "production"
        
        return False
    
    @staticmethod
    def get_safe_cors_origins(allow_all: bool = False) -> List[str]:
        """Get safe CORS origins configuration"""
        origins_env = os.getenv("ALLOWED_ORIGINS", "")
        
        if allow_all and os.getenv("ENV") != "production":
            return ["*"]
        
        if origins_env:
            return [o.strip() for o in origins_env.split(",")]
        
        # Default safe origins
        return [
            "http://localhost:3000",
            "http://localhost:8080",
            "http://127.0.0.1:3000",
            "http://127.0.0.1:8080"
        ]


class RateLimitValidator:
    """Validate rate limiting rules"""
    
    @staticmethod
    def validate_rate_limit_config(requests_per_minute: int) -> bool:
        """Validate rate limit configuration"""
        return 1 <= requests_per_minute <= 10000
    
    @staticmethod
    def get_safe_rate_limits() -> dict:
        """Get safe rate limits for different endpoints"""
        return {
            "default": 60,  # 60 requests per minute
            "auth": 10,  # 10 auth attempts per minute
            "podcasts": 5,  # 5 podcast generations per minute
            "search": 100,  # 100 searches per minute
            "chat": 50,  # 50 chat messages per minute
            "transform": 10  # 10 transformations per minute
        }
