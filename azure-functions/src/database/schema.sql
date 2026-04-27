-- Uhambo Study Platform Database Schema
-- Azure SQL Database Schema

-- Users table for authentication and profile
CREATE TABLE Users (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    email NVARCHAR(255) NOT NULL UNIQUE,
    passwordHash NVARCHAR(255) NOT NULL,
    firstName NVARCHAR(100) NOT NULL,
    lastName NVARCHAR(100) NOT NULL,
    school NVARCHAR(200),
    gradeLevel INT,
    dateOfBirth DATE,
    profilePictureUrl NVARCHAR(500),
    b2cObjectId NVARCHAR(255),
    isActive BIT DEFAULT 1,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Lectures table for uploaded lectures
CREATE TABLE Lectures (
    id NVARCHAR(255) PRIMARY KEY,
    title NVARCHAR(MAX) NOT NULL,
    course NVARCHAR(MAX) NOT NULL,
    userId NVARCHAR(255) NOT NULL,
    blobUrl NVARCHAR(MAX) NOT NULL,
    transcript NVARCHAR(MAX),
    summary NVARCHAR(MAX),
    keyConcepts NVARCHAR(MAX),
    flashcards NVARCHAR(MAX),
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Create index for userId queries
CREATE INDEX idx_lectures_userId ON Lectures(userId);

-- Podcasts table for generated podcasts
CREATE TABLE Podcasts (
    id NVARCHAR(255) PRIMARY KEY,
    lectureId NVARCHAR(255) NOT NULL REFERENCES Lectures(id) ON DELETE CASCADE,
    userId NVARCHAR(255) NOT NULL,
    title NVARCHAR(MAX) NOT NULL,
    audioUrl NVARCHAR(MAX) NOT NULL,
    script NVARCHAR(MAX),
    durationMinutes INT DEFAULT 0,
    status NVARCHAR(50) DEFAULT 'completed',
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Create indexes for podcast queries
CREATE INDEX idx_podcasts_lectureId ON Podcasts(lectureId);
CREATE INDEX idx_podcasts_userId ON Podcasts(userId);

-- Lessons table for educational content
CREATE TABLE Lessons (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    title NVARCHAR(300) NOT NULL,
    description NVARCHAR(MAX),
    subject NVARCHAR(100) NOT NULL,
    gradeLevel INT NOT NULL,
    difficultyLevel INT DEFAULT 1,
    estimatedDuration INT,
    contentUrl NVARCHAR(500),
    thumbnailUrl NVARCHAR(500),
    isActive BIT DEFAULT 1,
    createdBy UNIQUEIDENTIFIER REFERENCES Users(id),
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- User progress tracking
CREATE TABLE UserProgress (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    lessonId UNIQUEIDENTIFIER NOT NULL REFERENCES Lessons(id),
    status NVARCHAR(50) NOT NULL,
    completionPercentage DECIMAL(5,2) DEFAULT 0.00,
    score INT,
    timeSpent INT DEFAULT 0,
    startedAt DATETIME2,
    completedAt DATETIME2,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Gamification points and badges
CREATE TABLE UserPoints (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    points INT DEFAULT 0,
    pointsType NVARCHAR(50),
    sourceId UNIQUEIDENTIFIER,
    createdAt DATETIME2 DEFAULT GETDATE()
);

CREATE TABLE Badges (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    description NVARCHAR(500),
    iconUrl NVARCHAR(500),
    criteria NVARCHAR(MAX),
    pointsValue INT DEFAULT 0,
    isActive BIT DEFAULT 1,
    createdAt DATETIME2 DEFAULT GETDATE()
);

CREATE TABLE UserBadges (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    badgeId UNIQUEIDENTIFIER NOT NULL REFERENCES Badges(id),
    earnedAt DATETIME2 DEFAULT GETDATE()
);

-- Study streaks
CREATE TABLE StudyStreaks (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    currentStreak INT DEFAULT 0,
    longestStreak INT DEFAULT 0,
    lastStudyDate DATE,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Embeddings for vector search
CREATE TABLE LectureEmbeddings (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    lectureId NVARCHAR(255) NOT NULL REFERENCES Lectures(id) ON DELETE CASCADE,
    userId NVARCHAR(255) NOT NULL,
    chunkIndex INT NOT NULL,
    chunkText NVARCHAR(MAX),
    embedding NVARCHAR(MAX),  -- Store as JSON array of floats
    createdAt DATETIME2 DEFAULT GETDATE()
);

-- Create indexes for vector search
CREATE INDEX idx_embeddings_lectureId ON LectureEmbeddings(lectureId);
CREATE INDEX idx_embeddings_userId ON LectureEmbeddings(userId);

-- Password reset tokens
CREATE TABLE PasswordResets (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    token NVARCHAR(MAX) NOT NULL,
    tokenExpiry DATETIME2 NOT NULL,
    isUsed BIT DEFAULT 0,
    usedAt DATETIME2,
    createdAt DATETIME2 DEFAULT GETDATE()
);

-- Create indexes for password resets
CREATE INDEX idx_passwordResets_token ON PasswordResets(token);
CREATE INDEX idx_passwordResets_userId ON PasswordResets(userId);

-- Email verification tokens
CREATE TABLE EmailVerifications (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    token NVARCHAR(MAX) NOT NULL,
    tokenExpiry DATETIME2 NOT NULL,
    isVerified BIT DEFAULT 0,
    verifiedAt DATETIME2,
    createdAt DATETIME2 DEFAULT GETDATE()
);

-- Create indexes for email verifications
CREATE INDEX idx_emailVerifications_token ON EmailVerifications(token);
CREATE INDEX idx_emailVerifications_userId ON EmailVerifications(userId);
