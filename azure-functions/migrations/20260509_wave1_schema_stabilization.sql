-- Wave 1: Schema stabilization for auth and lectures

IF COL_LENGTH('Users', 'emailVerified') IS NULL
BEGIN
    ALTER TABLE Users ADD emailVerified BIT NOT NULL CONSTRAINT DF_Users_emailVerified DEFAULT 0;
END;

IF COL_LENGTH('Lectures', 'processingStatus') IS NULL
BEGIN
    ALTER TABLE Lectures ADD processingStatus NVARCHAR(50) NOT NULL CONSTRAINT DF_Lectures_processingStatus DEFAULT 'pending';
END;

IF COL_LENGTH('Lectures', 'processingError') IS NULL
BEGIN
    ALTER TABLE Lectures ADD processingError NVARCHAR(MAX) NULL;
END;

IF COL_LENGTH('Lectures', 'processedAt') IS NULL
BEGIN
    ALTER TABLE Lectures ADD processedAt DATETIME2 NULL;
END;

IF COL_LENGTH('Podcasts', 'durationMinutes') IS NULL
BEGIN
    ALTER TABLE Podcasts ADD durationMinutes INT NOT NULL CONSTRAINT DF_Podcasts_durationMinutes DEFAULT 0;
END;

IF OBJECT_ID('TwoFASettings', 'U') IS NULL
BEGIN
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
END;

IF OBJECT_ID('UserGamificationState', 'U') IS NULL
BEGIN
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
END;

IF OBJECT_ID('UserDashboardLayouts', 'U') IS NULL
BEGIN
    CREATE TABLE UserDashboardLayouts (
        userId UNIQUEIDENTIFIER PRIMARY KEY REFERENCES Users(id),
        layoutJson NVARCHAR(MAX) NOT NULL,
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
END;

IF OBJECT_ID('LeagueProfiles', 'U') IS NULL
BEGIN
    CREATE TABLE LeagueProfiles (
        userId UNIQUEIDENTIFIER PRIMARY KEY REFERENCES Users(id),
        province NVARCHAR(80),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );
END;

IF OBJECT_ID('StudyGroups', 'U') IS NULL
BEGIN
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
END;

IF OBJECT_ID('StudyGroupMembers', 'U') IS NULL
BEGIN
    CREATE TABLE StudyGroupMembers (
        id UNIQUEIDENTIFIER PRIMARY KEY,
        groupId UNIQUEIDENTIFIER NOT NULL REFERENCES StudyGroups(id) ON DELETE CASCADE,
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        role NVARCHAR(40) NOT NULL DEFAULT 'member',
        joinedAt DATETIME2 DEFAULT GETDATE(),
        CONSTRAINT uq_studyGroupMember UNIQUE (groupId, userId)
    );
END;

IF OBJECT_ID('StudyGroupInvites', 'U') IS NULL
BEGIN
    CREATE TABLE StudyGroupInvites (
        id UNIQUEIDENTIFIER PRIMARY KEY,
        groupId UNIQUEIDENTIFIER NOT NULL REFERENCES StudyGroups(id) ON DELETE CASCADE,
        inviteCode NVARCHAR(16) NOT NULL UNIQUE,
        createdByUserId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id),
        expiresAt DATETIME2,
        createdAt DATETIME2 DEFAULT GETDATE()
    );
END;

IF OBJECT_ID('Leagues', 'U') IS NULL
BEGIN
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
END;

IF OBJECT_ID('LeagueMembers', 'U') IS NULL
BEGIN
    CREATE TABLE LeagueMembers (
        id UNIQUEIDENTIFIER PRIMARY KEY,
        leagueId UNIQUEIDENTIFIER NOT NULL REFERENCES Leagues(id) ON DELETE CASCADE,
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        joinedAt DATETIME2 DEFAULT GETDATE(),
        CONSTRAINT uq_leagueMember UNIQUE (leagueId, userId)
    );
END;

IF OBJECT_ID('Leaderboards', 'U') IS NULL
BEGIN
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
END;

IF OBJECT_ID('StudyPlans', 'U') IS NULL
BEGIN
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
END;

IF OBJECT_ID('MockTests', 'U') IS NULL
BEGIN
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

    CREATE INDEX idx_mockTests_userId ON MockTests(userId);
    CREATE INDEX idx_mockTests_folder ON MockTests(folder);
END;

IF OBJECT_ID('MockTestCompletions', 'U') IS NULL
BEGIN
    CREATE TABLE MockTestCompletions (
        id UNIQUEIDENTIFIER PRIMARY KEY,
        mockTestId UNIQUEIDENTIFIER NOT NULL REFERENCES MockTests(id) ON DELETE CASCADE,
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        scoreJson NVARCHAR(MAX),
        marked BIT NOT NULL DEFAULT 0,
        completedAt DATETIME2 DEFAULT GETDATE(),
        CONSTRAINT uq_mockTestCompletion UNIQUE (mockTestId, userId)
    );

    CREATE INDEX idx_mockTestCompletions_userId ON MockTestCompletions(userId);
END;
