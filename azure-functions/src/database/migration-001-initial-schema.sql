-- Uhambo Database Migration Script
-- Run this script on your Azure SQL Database to set up the initial schema

-- DROP existing tables if needed (for fresh start)
-- DROP TABLE IF EXISTS UserBadges;
-- DROP TABLE IF EXISTS Badges;
-- DROP TABLE IF EXISTS UserPoints;
-- DROP TABLE IF EXISTS StudyStreaks;
-- DROP TABLE IF EXISTS UserProgress;
-- DROP TABLE IF EXISTS Lessons;
-- DROP TABLE IF EXISTS Lectures;
-- DROP TABLE IF EXISTS Users;

-- Create Users table (authentication & profiles)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Users')
BEGIN
    CREATE TABLE Users (
        id NVARCHAR(36) PRIMARY KEY,
        email NVARCHAR(255) NOT NULL UNIQUE,
        passwordHash NVARCHAR(255) NOT NULL,
        firstName NVARCHAR(100) NOT NULL,
        lastName NVARCHAR(100) NOT NULL,
        studyField NVARCHAR(200),
        studyYear NVARCHAR(50),
        studyChallenge NVARCHAR(200),
        school NVARCHAR(200),
        gradeLevel INT,
        dateOfBirth DATE,
        profilePictureUrl NVARCHAR(500),
        b2cObjectId NVARCHAR(255),
        isActive BIT DEFAULT 1,
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_users_email ON Users(email);
    PRINT 'Created Users table';
END;

-- Create Sources table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Sources')
BEGIN
    CREATE TABLE Sources (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        title NVARCHAR(MAX) NOT NULL,
        sourceType NVARCHAR(50) NOT NULL,
        content NVARCHAR(MAX),
        url NVARCHAR(MAX),
        originalName NVARCHAR(MAX),
        mimeType NVARCHAR(255),
        transcript NVARCHAR(MAX),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_sources_userId ON Sources(userId);
    PRINT 'Created Sources table';
END;

-- Create Lectures table (uploaded recordings)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Lectures')
BEGIN
    CREATE TABLE Lectures (
        id NVARCHAR(36) PRIMARY KEY,
        title NVARCHAR(MAX) NOT NULL,
        course NVARCHAR(MAX) NOT NULL,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        blobUrl NVARCHAR(MAX) NOT NULL,
        transcript NVARCHAR(MAX),
        summary NVARCHAR(MAX),
        keyConcepts NVARCHAR(MAX),
        flashcards NVARCHAR(MAX),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_lectures_userId ON Lectures(userId);
    PRINT 'Created Lectures table';
END;

-- Create Notes table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Notes')
BEGIN
    CREATE TABLE Notes (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        subject NVARCHAR(MAX) NOT NULL,
        title NVARCHAR(MAX) NOT NULL,
        content NVARCHAR(MAX) NOT NULL,
        tags NVARCHAR(MAX),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_notes_userId ON Notes(userId);
    PRINT 'Created Notes table';
END;

-- Create Lessons table (curated educational content)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Lessons')
BEGIN
    CREATE TABLE Lessons (
        id NVARCHAR(36) PRIMARY KEY,
        title NVARCHAR(300) NOT NULL,
        description NVARCHAR(MAX),
        subject NVARCHAR(100) NOT NULL,
        gradeLevel INT NOT NULL,
        difficultyLevel INT DEFAULT 1,
        estimatedDuration INT,
        contentUrl NVARCHAR(500),
        thumbnailUrl NVARCHAR(500),
        isActive BIT DEFAULT 1,
        createdBy NVARCHAR(36) REFERENCES Users(id),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_lessons_subject ON Lessons(subject);
    CREATE INDEX idx_lessons_gradeLevel ON Lessons(gradeLevel);
    PRINT 'Created Lessons table';
END;

-- Create UserProgress table (lesson tracking)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'UserProgress')
BEGIN
    CREATE TABLE UserProgress (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        lessonId NVARCHAR(36) NOT NULL REFERENCES Lessons(id),
        status NVARCHAR(50) NOT NULL,
        completionPercentage DECIMAL(5, 2) DEFAULT 0.00,
        score INT,
        timeSpent INT DEFAULT 0,
        startedAt DATETIME2,
        completedAt DATETIME2,
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_userProgress_userId ON UserProgress(userId);
    CREATE INDEX idx_userProgress_lessonId ON UserProgress(lessonId);
    PRINT 'Created UserProgress table';
END;

-- Create UserPoints table (gamification)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'UserPoints')
BEGIN
    CREATE TABLE UserPoints (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        points INT DEFAULT 0,
        pointsType NVARCHAR(50),
        sourceId NVARCHAR(36),
        createdAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_userPoints_userId ON UserPoints(userId);
    PRINT 'Created UserPoints table';
END;

-- Create Badges table (achievement definitions)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Badges')
BEGIN
    CREATE TABLE Badges (
        id NVARCHAR(36) PRIMARY KEY,
        name NVARCHAR(100) NOT NULL,
        description NVARCHAR(MAX),
        iconUrl NVARCHAR(500),
        criteria NVARCHAR(MAX),
        pointsValue INT,
        isActive BIT DEFAULT 1,
        createdAt DATETIME2 DEFAULT GETDATE()
    );
    PRINT 'Created Badges table';
END;

-- Create UserBadges table (earned badges)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'UserBadges')
BEGIN
    CREATE TABLE UserBadges (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        badgeId NVARCHAR(36) NOT NULL REFERENCES Badges(id),
        earnedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_userBadges_userId ON UserBadges(userId);
    PRINT 'Created UserBadges table';
END;

-- Create StudyStreaks table (streak tracking)
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'StudyStreaks')
BEGIN
    CREATE TABLE StudyStreaks (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL UNIQUE REFERENCES Users(id),
        currentStreak INT DEFAULT 0,
        longestStreak INT DEFAULT 0,
        lastStudyDate DATE,
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_studyStreaks_userId ON StudyStreaks(userId);
    PRINT 'Created StudyStreaks table';
END;

-- Create Conversations table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Conversations')
BEGIN
    CREATE TABLE Conversations (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        title NVARCHAR(MAX) NOT NULL,
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_conversations_userId ON Conversations(userId);
    PRINT 'Created Conversations table';
END;

-- Create Messages table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Messages')
BEGIN
    CREATE TABLE Messages (
        id NVARCHAR(36) PRIMARY KEY,
        conversationId NVARCHAR(36) NOT NULL REFERENCES Conversations(id),
        role NVARCHAR(20) NOT NULL,
        content NVARCHAR(MAX) NOT NULL,
        sources NVARCHAR(MAX),
        createdAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_messages_conversationId ON Messages(conversationId);
    PRINT 'Created Messages table';
END;

-- Create Flashcards table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Flashcards')
BEGIN
    CREATE TABLE Flashcards (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        front NVARCHAR(MAX) NOT NULL,
        back NVARCHAR(MAX) NOT NULL,
        subject NVARCHAR(255),
        sourceId NVARCHAR(36),
        interval INT DEFAULT 1,
        easeFactor DECIMAL(4, 2) DEFAULT 2.5,
        nextReviewDate DATETIME2 DEFAULT GETDATE(),
        reviewCount INT DEFAULT 0,
        lastReviewDate DATETIME2,
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_flashcards_userId ON Flashcards(userId);
    CREATE INDEX idx_flashcards_nextReviewDate ON Flashcards(nextReviewDate);
    PRINT 'Created Flashcards table';
END;

-- Create Podcasts table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'Podcasts')
BEGIN
    CREATE TABLE Podcasts (
        id NVARCHAR(36) PRIMARY KEY,
        userId NVARCHAR(36) NOT NULL REFERENCES Users(id),
        lectureId NVARCHAR(36),
        title NVARCHAR(MAX) NOT NULL,
        script NVARCHAR(MAX),
        audioUrl NVARCHAR(MAX),
        voiceName NVARCHAR(255) DEFAULT 'en-US-AriaNeural',
        estimatedDuration INT DEFAULT 0,
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
    CREATE INDEX idx_podcasts_userId ON Podcasts(userId);
    CREATE INDEX idx_podcasts_lectureId ON Podcasts(lectureId);
    PRINT 'Created Podcasts table';
END;

-- Verify all tables created
SELECT 
    name AS TableName,
    create_date AS CreatedDate
FROM sys.tables
WHERE name IN ('Users', 'Lectures', 'Lessons', 'UserProgress', 'UserPoints', 'Badges', 'UserBadges', 'StudyStreaks', 'Podcasts')
ORDER BY create_date;

PRINT 'Database initialization complete!';
