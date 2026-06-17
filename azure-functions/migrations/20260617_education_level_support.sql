-- Education Level Support: High School + University dual-mode
-- Adds educationLevel discriminator to Users, Courses, SemesterTargets, Leagues
-- Creates APS tracking tables for high school university admission readiness

-- 1. Users table: add education level fields
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Users') AND name = 'educationLevel')
    ALTER TABLE Users ADD educationLevel NVARCHAR(20) NULL;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Users') AND name = 'institutionName')
    ALTER TABLE Users ADD institutionName NVARCHAR(255) NULL;

-- gradeLevel may already exist from earlier signup migration; guard it
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Users') AND name = 'gradeLevel')
    ALTER TABLE Users ADD gradeLevel INT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Users') AND name = 'degreeProgramme')
    ALTER TABLE Users ADD degreeProgramme NVARCHAR(255) NULL;

-- 2. Courses table: make semester nullable, add education level + term
-- semester was NOT NULL — relax constraint for high school subjects
IF EXISTS (
    SELECT 1 FROM sys.columns c
    INNER JOIN sys.tables t ON c.object_id = t.object_id
    WHERE t.name = 'Courses' AND c.name = 'semester' AND c.is_nullable = 0
)
BEGIN
    -- Drop any default constraint on semester first
    DECLARE @dfName NVARCHAR(255);
    SELECT @dfName = dc.name
    FROM sys.default_constraints dc
    INNER JOIN sys.columns c ON dc.parent_object_id = c.object_id AND dc.parent_column_id = c.column_id
    WHERE dc.parent_object_id = OBJECT_ID('Courses') AND c.name = 'semester';
    IF @dfName IS NOT NULL
        EXEC('ALTER TABLE Courses DROP CONSTRAINT ' + @dfName);

    ALTER TABLE Courses ALTER COLUMN semester NVARCHAR(50) NULL;
END;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Courses') AND name = 'educationLevel')
    ALTER TABLE Courses ADD educationLevel NVARCHAR(20) NULL;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Courses') AND name = 'term')
    ALTER TABLE Courses ADD term NVARCHAR(50) NULL;

-- Index for education-level-scoped course queries
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'idx_courses_educationLevel' AND object_id = OBJECT_ID('Courses'))
    CREATE INDEX idx_courses_educationLevel ON Courses(educationLevel);

-- 3. SemesterTargets: add education level + APS target
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('SemesterTargets') AND name = 'educationLevel')
    ALTER TABLE SemesterTargets ADD educationLevel NVARCHAR(20) NULL;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('SemesterTargets') AND name = 'targetAPS')
    ALTER TABLE SemesterTargets ADD targetAPS DECIMAL(4, 1) NULL;

-- 4. APS Requirements: university admission criteria
IF OBJECT_ID('APSRequirements', 'U') IS NULL
BEGIN
    CREATE TABLE APSRequirements (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        institutionName NVARCHAR(255) NOT NULL,
        programmeName NVARCHAR(255) NOT NULL,
        minAPS DECIMAL(4, 1) NOT NULL,
        minMaths DECIMAL(4, 1) NULL,
        minEnglish DECIMAL(4, 1) NULL,
        minScience DECIMAL(4, 1) NULL,
        notes NVARCHAR(MAX),
        createdAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_apsReq_institution ON APSRequirements(institutionName);
END;

-- 5. APS Snapshots: track user APS over time
IF OBJECT_ID('APSSnapshots', 'U') IS NULL
BEGIN
    CREATE TABLE APSSnapshots (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        currentAPS DECIMAL(4, 1) NOT NULL DEFAULT 0,
        projectedAPS DECIMAL(4, 1) NOT NULL DEFAULT 0,
        targetAPS DECIMAL(4, 1) NULL,
        subjectCount INT NOT NULL DEFAULT 0,
        snapshotDate DATE NOT NULL,
        createdAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_apsSnapshots_userId ON APSSnapshots(userId);
    CREATE INDEX idx_apsSnapshots_date ON APSSnapshots(snapshotDate);
END;

-- 6. Leagues table: add education level dimensions
IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Leagues') AND name = 'educationLevel')
    ALTER TABLE Leagues ADD educationLevel NVARCHAR(20) NULL;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Leagues') AND name = 'gradeLevel')
    ALTER TABLE Leagues ADD gradeLevel INT NULL;

IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('Leagues') AND name = 'subjectName')
    ALTER TABLE Leagues ADD subjectName NVARCHAR(255) NULL;

-- Index for education-level-scoped league queries
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'idx_leagues_educationLevel' AND object_id = OBJECT_ID('Leagues'))
    CREATE INDEX idx_leagues_educationLevel ON Leagues(educationLevel);
