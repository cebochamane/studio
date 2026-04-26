"""Database models and schema management"""

from datetime import datetime
from typing import Optional
import json

class PodcastModel:
    """Podcast database model"""
    def __init__(self, podcast_id: str, lecture_id: int, title: str, 
                 audio_url: str, script: str, duration_minutes: int,
                 speakers_config: dict, status: str = "completed"):
        self.podcast_id = podcast_id
        self.lecture_id = lecture_id
        self.title = title
        self.audio_url = audio_url
        self.script = script
        self.duration_minutes = duration_minutes
        self.speakers_config = speakers_config
        self.status = status
        self.created_at = datetime.utcnow()
    
    def to_dict(self):
        return {
            "podcast_id": self.podcast_id,
            "lecture_id": self.lecture_id,
            "title": self.title,
            "audio_url": self.audio_url,
            "script": self.script,
            "duration_minutes": self.duration_minutes,
            "speakers_config": self.speakers_config,
            "status": self.status,
            "created_at": self.created_at.isoformat()
        }


class ConversationModel:
    """Chat conversation database model"""
    def __init__(self, conversation_id: str, user_id: str, title: str):
        self.conversation_id = conversation_id
        self.user_id = user_id
        self.title = title
        self.created_at = datetime.utcnow()
        self.updated_at = datetime.utcnow()
    
    def to_dict(self):
        return {
            "conversation_id": self.conversation_id,
            "user_id": self.user_id,
            "title": self.title,
            "created_at": self.created_at.isoformat(),
            "updated_at": self.updated_at.isoformat()
        }


class MessageModel:
    """Chat message database model"""
    def __init__(self, message_id: str, conversation_id: str, role: str,
                 content: str, sources: list = None):
        self.message_id = message_id
        self.conversation_id = conversation_id
        self.role = role  # "user" or "assistant"
        self.content = content
        self.sources = sources or []
        self.created_at = datetime.utcnow()
    
    def to_dict(self):
        return {
            "message_id": self.message_id,
            "conversation_id": self.conversation_id,
            "role": self.role,
            "content": self.content,
            "sources": self.sources,
            "created_at": self.created_at.isoformat()
        }


class TransformationModel:
    """Content transformation database model"""
    def __init__(self, transformation_id: str, lecture_id: int,
                 transformation_type: str, result: dict, ai_provider: str):
        self.transformation_id = transformation_id
        self.lecture_id = lecture_id
        self.transformation_type = transformation_type
        self.result = result
        self.ai_provider = ai_provider
        self.created_at = datetime.utcnow()
    
    def to_dict(self):
        return {
            "transformation_id": self.transformation_id,
            "lecture_id": self.lecture_id,
            "transformation_type": self.transformation_type,
            "result": self.result,
            "ai_provider": self.ai_provider,
            "created_at": self.created_at.isoformat()
        }


# SQL Schema Extensions for Phase 2
SQL_SCHEMA_EXTENSIONS = """
-- Podcast Storage
CREATE TABLE Podcasts (
    podcast_id NVARCHAR(255) PRIMARY KEY,
    lecture_id INT NOT NULL FOREIGN KEY REFERENCES Lectures(id),
    title NVARCHAR(MAX) NOT NULL,
    audio_url NVARCHAR(MAX) NOT NULL,
    script NVARCHAR(MAX),
    speakers_config NVARCHAR(MAX),  -- JSON
    duration_minutes INT,
    status NVARCHAR(50) DEFAULT 'processing',  -- processing, completed, failed
    created_at DATETIME DEFAULT GETUTCDATE()
);

CREATE INDEX idx_podcasts_lecture ON Podcasts(lecture_id);
CREATE INDEX idx_podcasts_status ON Podcasts(status);

-- Chat Conversations
CREATE TABLE Conversations (
    conversation_id NVARCHAR(255) PRIMARY KEY,
    user_id NVARCHAR(255) NOT NULL,
    title NVARCHAR(MAX) NOT NULL,
    created_at DATETIME DEFAULT GETUTCDATE(),
    updated_at DATETIME DEFAULT GETUTCDATE()
);

CREATE INDEX idx_conversations_user ON Conversations(user_id);

-- Chat Messages
CREATE TABLE Messages (
    message_id NVARCHAR(255) PRIMARY KEY,
    conversation_id NVARCHAR(255) NOT NULL FOREIGN KEY REFERENCES Conversations(conversation_id),
    role NVARCHAR(50) NOT NULL,  -- user, assistant
    content NVARCHAR(MAX) NOT NULL,
    sources NVARCHAR(MAX),  -- JSON array
    created_at DATETIME DEFAULT GETUTCDATE()
);

CREATE INDEX idx_messages_conversation ON Messages(conversation_id);

-- Content Transformations
CREATE TABLE Transformations (
    transformation_id NVARCHAR(255) PRIMARY KEY,
    lecture_id INT NOT NULL FOREIGN KEY REFERENCES Lectures(id),
    transformation_type NVARCHAR(50) NOT NULL,  -- summary, quiz, flashcards, etc
    result NVARCHAR(MAX) NOT NULL,  -- JSON
    ai_provider NVARCHAR(50),
    created_at DATETIME DEFAULT GETUTCDATE()
);

CREATE INDEX idx_transformations_lecture ON Transformations(lecture_id);
CREATE INDEX idx_transformations_type ON Transformations(transformation_type);

-- Embeddings Metadata (for vector search tracking)
CREATE TABLE EmbeddingsMetadata (
    embedding_id NVARCHAR(255) PRIMARY KEY,
    lecture_id INT NOT NULL FOREIGN KEY REFERENCES Lectures(id),
    content_hash NVARCHAR(255),
    model_name NVARCHAR(255) DEFAULT 'sentence-transformers/all-MiniLM-L6-v2',
    embedding_vector VARBINARY(MAX),  -- Binary representation of vector
    created_at DATETIME DEFAULT GETUTCDATE(),
    updated_at DATETIME DEFAULT GETUTCDATE()
);

CREATE INDEX idx_embeddings_lecture ON EmbeddingsMetadata(lecture_id);
"""
