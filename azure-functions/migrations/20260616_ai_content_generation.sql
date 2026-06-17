-- AI Content Generation Layer - Schema Extensions
-- Adds course-aware knowledge chunks, AI-generated flashcards/quizzes, and podcast types

-- ============================================================
-- 1. Extend Flashcards table with course context and card types
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Flashcards') AND name = 'courseId')
BEGIN
    ALTER TABLE Flashcards ADD courseId UNIQUEIDENTIFIER NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Flashcards') AND name = 'topic')
BEGIN
    ALTER TABLE Flashcards ADD topic NVARCHAR(255) NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Flashcards') AND name = 'cardType')
BEGIN
    ALTER TABLE Flashcards ADD cardType NVARCHAR(50) NULL;
END;

-- Index for course-scoped flashcard queries
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'idx_flashcards_courseId' AND object_id = OBJECT_ID('Flashcards'))
BEGIN
    CREATE INDEX idx_flashcards_courseId ON Flashcards(courseId);
END;

-- ============================================================
-- 2. Course Knowledge Chunks - unified course knowledge base
-- ============================================================

IF OBJECT_ID('CourseKnowledgeChunks', 'U') IS NULL
BEGIN
    CREATE TABLE CourseKnowledgeChunks (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        courseId UNIQUEIDENTIFIER NOT NULL,
        userId UNIQUEIDENTIFIER NOT NULL,
        sourceId NVARCHAR(255),
        chunkIndex INT NOT NULL DEFAULT 0,
        chunkText NVARCHAR(MAX) NOT NULL,
        topic NVARCHAR(255),
        sourceType NVARCHAR(50),
        createdAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_courseKnowledge_courseId_userId ON CourseKnowledgeChunks(courseId, userId);
    CREATE INDEX idx_courseKnowledge_sourceId ON CourseKnowledgeChunks(sourceId);
END;

-- ============================================================
-- 3. Generated Quizzes - AI-generated MCQs per course
-- ============================================================

IF OBJECT_ID('GeneratedQuizzes', 'U') IS NULL
BEGIN
    CREATE TABLE GeneratedQuizzes (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL,
        courseId UNIQUEIDENTIFIER NOT NULL,
        question NVARCHAR(MAX) NOT NULL,
        optionA NVARCHAR(MAX) NOT NULL,
        optionB NVARCHAR(MAX) NOT NULL,
        optionC NVARCHAR(MAX) NOT NULL,
        optionD NVARCHAR(MAX) NOT NULL,
        correctOption NVARCHAR(1) NOT NULL,  -- A, B, C, or D
        explanation NVARCHAR(MAX),
        difficulty NVARCHAR(20) NOT NULL DEFAULT 'medium',  -- easy, medium, hard, exam
        topic NVARCHAR(255),
        sourceReference NVARCHAR(255),
        completed BIT NOT NULL DEFAULT 0,
        createdAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_generatedQuizzes_userId_courseId ON GeneratedQuizzes(userId, courseId);
    CREATE INDEX idx_generatedQuizzes_courseId ON GeneratedQuizzes(courseId);
END;

-- ============================================================
-- 4. Extend Podcasts table with course context and type
-- ============================================================

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Podcasts') AND name = 'courseId')
BEGIN
    ALTER TABLE Podcasts ADD courseId UNIQUEIDENTIFIER NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Podcasts') AND name = 'podcastType')
BEGIN
    ALTER TABLE Podcasts ADD podcastType NVARCHAR(50) NULL;
END;

-- Index for course-scoped podcast queries
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'idx_podcasts_courseId' AND object_id = OBJECT_ID('Podcasts'))
BEGIN
    CREATE INDEX idx_podcasts_courseId ON Podcasts(courseId);
END;
