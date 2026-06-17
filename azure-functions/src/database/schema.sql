-- Uhambo Study Platform Database Schema
-- Azure SQL Database Schema

-- Users table for authentication and profile
CREATE TABLE Users (
    id UNIQUEIDENTIFIER PRIMARY KEY,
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
    emailVerified BIT DEFAULT 0,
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
    processingStatus NVARCHAR(50) NOT NULL DEFAULT 'pending',
    processingError NVARCHAR(MAX),
    transcript NVARCHAR(MAX),
    summary NVARCHAR(MAX),
    keyConcepts NVARCHAR(MAX),
    flashcards NVARCHAR(MAX),
    processedAt DATETIME2,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Create index for userId queries
CREATE INDEX idx_lectures_userId ON Lectures(userId);

-- Notes table for user notes
CREATE TABLE Notes (
    id NVARCHAR(255) PRIMARY KEY,
    userId NVARCHAR(255) NOT NULL,
    subject NVARCHAR(MAX) NOT NULL,
    title NVARCHAR(MAX) NOT NULL,
    content NVARCHAR(MAX) NOT NULL,
    tags NVARCHAR(MAX),
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

CREATE INDEX idx_notes_userId ON Notes(userId);

-- Sources table for imported study content
CREATE TABLE Sources (
    id NVARCHAR(255) PRIMARY KEY,
    userId NVARCHAR(255) NOT NULL,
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

-- Flashcards table with spaced repetition tracking
CREATE TABLE Flashcards (
    id NVARCHAR(255) PRIMARY KEY,
    userId NVARCHAR(255) NOT NULL,
    front NVARCHAR(MAX) NOT NULL,
    back NVARCHAR(MAX) NOT NULL,
    subject NVARCHAR(255),
    sourceId NVARCHAR(255),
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

-- Podcasts table for generated podcasts
CREATE TABLE Podcasts (
    id NVARCHAR(255) PRIMARY KEY,
    userId NVARCHAR(255) NOT NULL,
    lectureId NVARCHAR(255),
    title NVARCHAR(MAX) NOT NULL,
    script NVARCHAR(MAX),
    audioUrl NVARCHAR(MAX),
    voiceName NVARCHAR(255) DEFAULT 'en-US-AriaNeural',
    durationMinutes INT DEFAULT 0,
    estimatedDuration INT DEFAULT 0,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Create indexes for podcast queries
CREATE INDEX idx_podcasts_userId ON Podcasts(userId);
CREATE INDEX idx_podcasts_lectureId ON Podcasts(lectureId);

-- Chat conversations
CREATE TABLE Conversations (
    id NVARCHAR(255) PRIMARY KEY,
    userId NVARCHAR(255) NOT NULL,
    title NVARCHAR(MAX) NOT NULL,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

CREATE INDEX idx_conversations_userId ON Conversations(userId);

-- Chat messages
CREATE TABLE Messages (
    id NVARCHAR(255) PRIMARY KEY,
    conversationId NVARCHAR(255) NOT NULL REFERENCES Conversations(id) ON DELETE CASCADE,
    role NVARCHAR(20) NOT NULL,
    content NVARCHAR(MAX) NOT NULL,
    sources NVARCHAR(MAX),
    createdAt DATETIME2 DEFAULT GETDATE()
);

CREATE INDEX idx_messages_conversationId ON Messages(conversationId);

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

-- Password reset tokens (token stored as SHA-256 hash, NOT plaintext)
CREATE TABLE PasswordResets (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    tokenHash NVARCHAR(64) NOT NULL,  -- SHA-256 hex hash of the reset token
    tokenExpiry DATETIME2 NOT NULL,
    isUsed BIT DEFAULT 0,
    usedAt DATETIME2,
    createdAt DATETIME2 DEFAULT GETDATE()
);

-- Create indexes for password resets
CREATE INDEX idx_passwordResets_tokenHash ON PasswordResets(tokenHash);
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

-- OAuth providers mapping (external auth)
CREATE TABLE OAuthProviders (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    provider NVARCHAR(50) NOT NULL,
    providerId NVARCHAR(255) NOT NULL,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

CREATE INDEX idx_oauthproviders_userId ON OAuthProviders(userId);
CREATE INDEX idx_oauthproviders_provider ON OAuthProviders(provider);

-- Two-factor auth settings
CREATE TABLE TwoFASettings (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL UNIQUE REFERENCES Users(id),
    enabled BIT NOT NULL DEFAULT 0,
    secret NVARCHAR(MAX),
    backupCodes NVARCHAR(MAX),
    lastVerified DATETIME2,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

CREATE INDEX idx_twofa_userId ON TwoFASettings(userId);

-- Server-persisted gamification state
CREATE TABLE UserGamificationState (
    userId UNIQUEIDENTIFIER PRIMARY KEY REFERENCES Users(id),
    xp INT NOT NULL DEFAULT 0,
    streak INT NOT NULL DEFAULT 0,
    longestStreak INT NOT NULL DEFAULT 0,
    lastStudyDate DATE,
    lastDailyLoginDate DATE,
    totalSessions INT NOT NULL DEFAULT 0,
    hasCompletedMockTest BIT NOT NULL DEFAULT 0,
    questsJson NVARCHAR(MAX) NOT NULL,
    activityLogJson NVARCHAR(MAX) NOT NULL,
    badgesJson NVARCHAR(MAX) NOT NULL,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Dashboard widget layout per user
CREATE TABLE UserDashboardLayouts (
    userId UNIQUEIDENTIFIER PRIMARY KEY REFERENCES Users(id),
    layoutJson NVARCHAR(MAX) NOT NULL,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- League profile / province selection
CREATE TABLE LeagueProfiles (
    userId UNIQUEIDENTIFIER PRIMARY KEY REFERENCES Users(id),
    province NVARCHAR(80),
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Study groups
CREATE TABLE StudyGroups (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    name NVARCHAR(200) NOT NULL,
    ownerUserId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    province NVARCHAR(80),
    inviteCode NVARCHAR(16) NOT NULL UNIQUE,
    leagueId UNIQUEIDENTIFIER NULL,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

CREATE TABLE StudyGroupMembers (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    groupId UNIQUEIDENTIFIER NOT NULL REFERENCES StudyGroups(id) ON DELETE CASCADE,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    role NVARCHAR(40) NOT NULL DEFAULT 'member',
    joinedAt DATETIME2 DEFAULT GETDATE(),
    CONSTRAINT uq_studyGroupMember UNIQUE (groupId, userId)
);

CREATE TABLE StudyGroupInvites (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    groupId UNIQUEIDENTIFIER NOT NULL REFERENCES StudyGroups(id) ON DELETE CASCADE,
    inviteCode NVARCHAR(16) NOT NULL UNIQUE,
    createdByUserId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
    expiresAt DATETIME2,
    createdAt DATETIME2 DEFAULT GETDATE()
);

-- Leagues and leaderboard persistence
CREATE TABLE Leagues (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    leagueType NVARCHAR(30) NOT NULL,
    name NVARCHAR(200) NOT NULL,
    province NVARCHAR(80),
    studyGroupId UNIQUEIDENTIFIER NULL,
    isActive BIT NOT NULL DEFAULT 1,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

CREATE TABLE LeagueMembers (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    leagueId UNIQUEIDENTIFIER NOT NULL REFERENCES Leagues(id) ON DELETE CASCADE,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    joinedAt DATETIME2 DEFAULT GETDATE(),
    CONSTRAINT uq_leagueMember UNIQUE (leagueId, userId)
);

CREATE TABLE Leaderboards (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    leagueId UNIQUEIDENTIFIER NOT NULL REFERENCES Leagues(id) ON DELETE CASCADE,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    rank INT NOT NULL,
    xp INT NOT NULL DEFAULT 0,
    streak INT NOT NULL DEFAULT 0,
    refreshedAt DATETIME2 DEFAULT GETDATE(),
    CONSTRAINT uq_leaderboard_entry UNIQUE (leagueId, userId)
);

-- Study plans for the dashboard planner widget
CREATE TABLE StudyPlans (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    subject NVARCHAR(200) NOT NULL,
    goal NVARCHAR(MAX) NOT NULL,
    duration INT NOT NULL DEFAULT 30,
    dueDate DATE NOT NULL,
    completed BIT NOT NULL DEFAULT 0,
    progress INT NOT NULL DEFAULT 0,
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

CREATE INDEX idx_studyPlans_userId ON StudyPlans(userId);
CREATE INDEX idx_studyPlans_dueDate ON StudyPlans(dueDate);

-- Persisted mock test sources and completions
CREATE TABLE MockTests (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    folder NVARCHAR(200) NOT NULL,
    title NVARCHAR(255) NOT NULL,
    notes NVARCHAR(MAX) NOT NULL,
    difficulty NVARCHAR(20) NOT NULL,
    mode NVARCHAR(20) NOT NULL,
    generatedJson NVARCHAR(MAX),
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

CREATE TABLE MockTestCompletions (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    mockTestId UNIQUEIDENTIFIER NOT NULL REFERENCES MockTests(id) ON DELETE CASCADE,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    scoreJson NVARCHAR(MAX),
    marked BIT NOT NULL DEFAULT 0,
    completedAt DATETIME2 DEFAULT GETDATE(),
    CONSTRAINT uq_mockTestCompletion UNIQUE (mockTestId, userId)
);

CREATE INDEX idx_mockTests_userId ON MockTests(userId);
CREATE INDEX idx_mockTests_folder ON MockTests(folder);
CREATE INDEX idx_mockTestCompletions_userId ON MockTestCompletions(userId);

-- ==================== Token Management ====================

-- Refresh tokens for JWT rotation
CREATE TABLE RefreshTokens (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    tokenHash NVARCHAR(64) NOT NULL,  -- SHA-256 hash of the refresh token
    expiresAt DATETIME2 NOT NULL,
    isRevoked BIT NOT NULL DEFAULT 0,
    revokedAt DATETIME2,
    deviceInfo NVARCHAR(500),
    createdAt DATETIME2 DEFAULT GETDATE()
);

CREATE INDEX idx_refreshTokens_userId ON RefreshTokens(userId);
CREATE INDEX idx_refreshTokens_tokenHash ON RefreshTokens(tokenHash);
CREATE INDEX idx_refreshTokens_expiresAt ON RefreshTokens(expiresAt);

-- JWT blacklist for logout/token revocation
CREATE TABLE TokenBlacklist (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    jti NVARCHAR(64) NOT NULL,  -- JWT ID claim
    userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
    expiresAt DATETIME2 NOT NULL,  -- When the blacklisted JWT expires (for cleanup)
    createdAt DATETIME2 DEFAULT GETDATE()
);

CREATE INDEX idx_tokenBlacklist_jti ON TokenBlacklist(jti);
CREATE INDEX idx_tokenBlacklist_expiresAt ON TokenBlacklist(expiresAt);
