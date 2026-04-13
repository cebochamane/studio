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

-- Lessons table for educational content
CREATE TABLE Lessons (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    title NVARCHAR(300) NOT NULL,
    description NVARCHAR(MAX),
    subject NVARCHAR(100) NOT NULL,
    gradeLevel INT NOT NULL,
    difficultyLevel INT DEFAULT 1,
    estimatedDuration INT, -- in minutes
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
    status NVARCHAR(50) NOT NULL, -- 'not_started', 'in_progress', 'completed'
    completionPercentage DECIMAL(5,2) DEFAULT 0.00,
    score INT,
    timeSpent INT DEFAULT 0, -- in minutes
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
    pointsType NVARCHAR(50), -- 'lesson_completion', 'streak', 'bonus'
    sourceId UNIQUEIDENTIFIER, -- reference to lesson or achievement
    createdAt DATETIME2 DEFAULT GETDATE()
);

CREATE TABLE Badges (
    id UNIQUEIDENTIFIER PRIMARY KEY,
    name NVARCHAR(100) NOT NULL,
    description NVARCHAR(500),
    iconUrl NVARCHAR(500),
    criteria NVARCHAR(MAX), -- JSON criteria for earning badge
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

-- Leaderboard
CREATE VIEW LeaderboardView AS
SELECT 
    u.id,
    u.firstName,
    u.lastName,
    u.school,
    u.gradeLevel,
    ISNULL(SUM(up.points), 0) as totalPoints,
    ISNULL(COUNT(DISTINCT ub.badgeId), 0) as badgeCount,
    ISNULL(ss.currentStreak, 0) as currentStreak
FROM Users u
LEFT JOIN UserPoints up ON u.id = up.userId
LEFT JOIN UserBadges ub ON u.id = ub.userId
LEFT JOIN StudyStreaks ss ON u.id = ss.userId
WHERE u.isActive = 1
GROUP BY u.id, u.firstName, u.lastName, u.school, u.gradeLevel, ss.currentStreak
ORDER BY totalPoints DESC;

-- User-uploaded Lectures (lecture recording and transcription storage)
CREATE TABLE Lectures (
    id NVARCHAR(36) PRIMARY KEY, -- UUID
    title NVARCHAR(255) NOT NULL,
    course NVARCHAR(255) NOT NULL,
    userId NVARCHAR(255) NOT NULL,
    blobUrl NVARCHAR(MAX) NOT NULL,
    transcript NVARCHAR(MAX),
    summary NVARCHAR(MAX),
    keyConcepts NVARCHAR(MAX), -- JSON array stored as string
    flashcards NVARCHAR(MAX), -- JSON array stored as string
    createdAt DATETIME2 DEFAULT GETDATE(),
    updatedAt DATETIME2 DEFAULT GETDATE()
);

-- Indexes for performance
CREATE INDEX IX_Users_Email ON Users(email);
CREATE INDEX IX_UserProgress_UserId ON UserProgress(userId);
CREATE INDEX IX_UserProgress_LessonId ON UserProgress(lessonId);
CREATE INDEX IX_UserPoints_UserId ON UserPoints(userId);
CREATE INDEX IX_Lessons_Subject_Grade ON Lessons(subject, gradeLevel);
CREATE INDEX IX_Lectures_UserId ON Lectures(userId);
CREATE INDEX IX_Lectures_Course ON Lectures(course);
CREATE INDEX IX_Lectures_CreatedAt ON Lectures(createdAt);
