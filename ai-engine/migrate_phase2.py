#!/usr/bin/env python3
"""
Database Migration Script for Phase 2
Deploys new tables for Podcasts, Conversations, Messages, Transformations
Run with: python migrate_phase2.py
"""

import os
import sys
import pyodbc
from typing import Optional
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# SQL Schema for Phase 2 tables
SQL_SCHEMA = """
-- Create Podcasts table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Podcasts')
CREATE TABLE Podcasts (
    podcast_id NVARCHAR(MAX) PRIMARY KEY,
    lecture_id INT NOT NULL,
    title NVARCHAR(255) NOT NULL,
    audio_url NVARCHAR(MAX),
    script NVARCHAR(MAX),
    duration_minutes INT,
    speakers_config NVARCHAR(MAX),  -- JSON: {speakers: [{name, voice_id, style}], style}
    status NVARCHAR(50) DEFAULT 'pending',  -- pending, processing, completed, failed
    created_at DATETIME DEFAULT GETUTCDATE(),
    updated_at DATETIME DEFAULT GETUTCDATE(),
    FOREIGN KEY (lecture_id) REFERENCES Lectures(id)
);

-- Create Conversations table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Conversations')
CREATE TABLE Conversations (
    conversation_id NVARCHAR(MAX) PRIMARY KEY,
    user_id NVARCHAR(255) NOT NULL,
    title NVARCHAR(255),
    created_at DATETIME DEFAULT GETUTCDATE(),
    updated_at DATETIME DEFAULT GETUTCDATE(),
    FOREIGN KEY (user_id) REFERENCES Users(id)
);

-- Create Messages table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Messages')
CREATE TABLE Messages (
    message_id NVARCHAR(MAX) PRIMARY KEY,
    conversation_id NVARCHAR(MAX) NOT NULL,
    role NVARCHAR(50) NOT NULL,  -- 'user' or 'assistant'
    content NVARCHAR(MAX) NOT NULL,
    sources NVARCHAR(MAX),  -- JSON: [{lecture_id, title, excerpt}]
    created_at DATETIME DEFAULT GETUTCDATE(),
    FOREIGN KEY (conversation_id) REFERENCES Conversations(conversation_id)
);

-- Create Transformations table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Transformations')
CREATE TABLE Transformations (
    transformation_id NVARCHAR(MAX) PRIMARY KEY,
    lecture_id INT NOT NULL,
    transformation_type NVARCHAR(50) NOT NULL,  -- summary, quiz, flashcards, key_concepts, timeline
    result NVARCHAR(MAX) NOT NULL,  -- JSON with transformation result
    ai_provider NVARCHAR(50) NOT NULL,  -- openai, anthropic, google, groq
    created_at DATETIME DEFAULT GETUTCDATE(),
    FOREIGN KEY (lecture_id) REFERENCES Lectures(id)
);

-- Create EmbeddingsMetadata table (for vector search)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'EmbeddingsMetadata')
CREATE TABLE EmbeddingsMetadata (
    embedding_id NVARCHAR(MAX) PRIMARY KEY,
    lecture_id INT NOT NULL,
    content_hash NVARCHAR(MAX),
    embedding_model NVARCHAR(255),
    vector_size INT,
    created_at DATETIME DEFAULT GETUTCDATE(),
    FOREIGN KEY (lecture_id) REFERENCES Lectures(id)
);

-- Create indexes for performance
CREATE INDEX idx_podcasts_lecture ON Podcasts(lecture_id);
CREATE INDEX idx_podcasts_status ON Podcasts(status);
CREATE INDEX idx_conversations_user ON Conversations(user_id);
CREATE INDEX idx_messages_conversation ON Messages(conversation_id);
CREATE INDEX idx_messages_role ON Messages(role);
CREATE INDEX idx_transformations_lecture ON Transformations(lecture_id);
CREATE INDEX idx_transformations_type ON Transformations(transformation_type);
CREATE INDEX idx_embeddings_lecture ON EmbeddingsMetadata(lecture_id);

-- Create stored procedures for common operations

-- Get podcasts for a lecture
CREATE OR ALTER PROCEDURE sp_GetPodcastsByLecture
    @lecture_id INT
AS
BEGIN
    SELECT * FROM Podcasts WHERE lecture_id = @lecture_id ORDER BY created_at DESC;
END;

-- Get conversation history
CREATE OR ALTER PROCEDURE sp_GetConversationMessages
    @conversation_id NVARCHAR(MAX)
AS
BEGIN
    SELECT * FROM Messages WHERE conversation_id = @conversation_id ORDER BY created_at ASC;
END;

-- Get transformations for lecture
CREATE OR ALTER PROCEDURE sp_GetTransformationsByLecture
    @lecture_id INT
AS
BEGIN
    SELECT * FROM Transformations WHERE lecture_id = @lecture_id ORDER BY created_at DESC;
END;

-- Get user conversations
CREATE OR ALTER PROCEDURE sp_GetUserConversations
    @user_id NVARCHAR(255)
AS
BEGIN
    SELECT * FROM Conversations WHERE user_id = @user_id ORDER BY updated_at DESC;
END;
"""

def get_connection_string() -> str:
    """Get database connection string from environment"""
    conn_str = os.getenv('AZURE_SQL_CONNECTION_STRING')
    if not conn_str:
        raise ValueError("AZURE_SQL_CONNECTION_STRING environment variable not set")
    return conn_str

def connect_to_database(connection_string: str) -> Optional[pyodbc.Connection]:
    """Connect to Azure SQL database"""
    try:
        logger.info("🔌 Connecting to Azure SQL database...")
        conn = pyodbc.connect(connection_string)
        logger.info("✅ Connected successfully")
        return conn
    except Exception as e:
        logger.error(f"❌ Connection failed: {e}")
        return None

def execute_migration(conn: pyodbc.Connection) -> bool:
    """Execute migration SQL"""
    try:
        cursor = conn.cursor()
        
        logger.info("📊 Executing Phase 2 schema migration...")
        
        # Split SQL into individual statements
        statements = SQL_SCHEMA.split(';')
        
        for i, statement in enumerate(statements):
            statement = statement.strip()
            if not statement:
                continue
            
            logger.info(f"  Executing statement {i+1}/{len(statements)}...")
            cursor.execute(statement)
        
        conn.commit()
        logger.info("✅ Migration completed successfully")
        return True
    
    except Exception as e:
        logger.error(f"❌ Migration failed: {e}")
        conn.rollback()
        return False
    
    finally:
        cursor.close()

def verify_schema(conn: pyodbc.Connection) -> bool:
    """Verify that all tables were created"""
    try:
        cursor = conn.cursor()
        
        tables = [
            'Podcasts',
            'Conversations',
            'Messages',
            'Transformations',
            'EmbeddingsMetadata'
        ]
        
        logger.info("🔍 Verifying schema...")
        all_exist = True
        
        for table_name in tables:
            cursor.execute("""
                SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES 
                WHERE TABLE_NAME = ? AND TABLE_SCHEMA = 'dbo'
            """, (table_name,))
            
            exists = cursor.fetchone()[0] > 0
            status = "✅" if exists else "❌"
            logger.info(f"  {status} Table '{table_name}': {'exists' if exists else 'missing'}")
            
            if not exists:
                all_exist = False
        
        return all_exist
    
    except Exception as e:
        logger.error(f"Verification error: {e}")
        return False
    
    finally:
        cursor.close()

def main():
    """Main migration function"""
    try:
        # Get connection string
        conn_str = get_connection_string()
        
        # Connect to database
        conn = connect_to_database(conn_str)
        if not conn:
            sys.exit(1)
        
        # Execute migration
        success = execute_migration(conn)
        if not success:
            conn.close()
            sys.exit(1)
        
        # Verify schema
        verified = verify_schema(conn)
        
        conn.close()
        
        if verified:
            logger.info("\n🎉 Phase 2 database migration completed successfully!")
            logger.info("📚 New tables: Podcasts, Conversations, Messages, Transformations, EmbeddingsMetadata")
            return 0
        else:
            logger.error("\n❌ Schema verification failed")
            return 1
    
    except Exception as e:
        logger.error(f"❌ Error: {e}")
        return 1

if __name__ == "__main__":
    sys.exit(main())
