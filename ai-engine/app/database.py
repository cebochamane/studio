"""Database initialization and connection management"""

import logging
from typing import Optional, AsyncGenerator

try:
    from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker
    HAS_SQLALCHEMY = True
except ImportError:
    HAS_SQLALCHEMY = False
    async_sessionmaker = None
    AsyncSession = None

try:
    from surrealdb import Surreal
    HAS_SURREALDB = True
except ImportError:
    HAS_SURREALDB = False
    Surreal = None

from app.config import settings

logger = logging.getLogger(__name__)

# Global variables to hold the database clients
sql_engine: Optional[async_sessionmaker[AsyncSession]] = None
surreal_client: Optional[Surreal] = None


async def init_db():
    """Initialize database connections and tables"""
    global sql_engine, surreal_client
    try:
        logger.info("🔌 Initializing database connections...")

        # Initialize Azure SQL Database connection
        if settings.azure_sql_connection_string:
            if not HAS_SQLALCHEMY:
                logger.warning("SQLAlchemy not installed. Skipping Azure SQL initialization.")
            else:
                try:
                    logger.info("Connecting to Azure SQL Database...")
                    from sqlalchemy.ext.asyncio import create_async_engine
                    engine = create_async_engine(
                        settings.azure_sql_connection_string,
                        pool_size=settings.sql_pool_size,
                        max_overflow=settings.sql_max_overflow,
                        echo=settings.sql_echo,
                        pool_pre_ping=True,
                    )
                    sql_engine = async_sessionmaker(autocommit=False, autoflush=False, bind=engine)
                    logger.info("✅ Azure SQL Database connection established.")
                except Exception as e:
                    logger.warning(f"⚠️  Failed to connect to Azure SQL Database: {e}. Continuing without SQL...")
        else:
            logger.info("ℹ️  Azure SQL connection string not configured. Skipping SQL DB initialization.")

        # Initialize SurrealDB connection
        if settings.surrealdb_url:
            if not HAS_SURREALDB:
                logger.warning("SurrealDB not installed. Skipping SurrealDB initialization.")
            else:
                try:
                    logger.info("Connecting to SurrealDB...")
                    surreal_client = Surreal()
                    await surreal_client.connect(settings.surrealdb_url)
                    await surreal_client.signin({
                        "user": settings.surrealdb_user,
                        "pass": settings.surrealdb_pass,
                    })
                    await surreal_client.use(settings.surrealdb_namespace, settings.surrealdb_database)
                    logger.info("✅ SurrealDB connection established.")
                except Exception as e:
                    logger.warning(f"⚠️  Failed to connect to SurrealDB: {e}. Continuing without vector DB...")
        else:
            logger.info("ℹ️  SurrealDB URL not configured. Skipping SurrealDB initialization.")

        logger.info("✅ Database initialization complete (may be partial)")
    except Exception as e:
        # Log but don't fail - allow app to start in development mode
        logger.error(f"❌ Unexpected error during database initialization: {e}", exc_info=True)
        if settings.environment == "production":
            raise


async def close_db():
    """Close all database connections"""
    global surreal_client
    try:
        logger.info("🔌 Closing database connections...")
        if surreal_client:
            await surreal_client.close()
            logger.info("SurrealDB connection closed.")
        # SQLAlchemy engine does not need explicit closing of connections,
        # it's handled by the connection pool. We can dispose of the engine if needed.
        logger.info("✅ Database connections closed")
    except Exception as e:
        logger.error(f"❌ Error closing database: {e}")


async def get_sql_session() -> AsyncGenerator[AsyncSession, None]:
    """Dependency to get a new SQL session"""
    if not sql_engine:
        raise RuntimeError("SQL Database not initialized. Configure AZURE_SQL_CONNECTION_STRING in .env")
    async with sql_engine() as session:
        yield session


def get_surreal_client() -> Optional[Surreal]:
    """Dependency to get the SurrealDB client"""
    if not surreal_client:
        logger.warning("SurrealDB not initialized. Vector search functionality unavailable.")
        return None
    return surreal_client
