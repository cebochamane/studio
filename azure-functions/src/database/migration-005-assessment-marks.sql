-- Migration 005: AssessmentMarks table
-- Run once in Azure SQL (portal Query editor or SSMS)

IF NOT EXISTS (SELECT 1 FROM sys.tables WHERE name = 'AssessmentMarks')
BEGIN
  CREATE TABLE AssessmentMarks (
    id               NVARCHAR(36)  NOT NULL PRIMARY KEY,
    courseId         NVARCHAR(36)  NOT NULL,
    assessmentId     NVARCHAR(36)  NOT NULL,
    userId           NVARCHAR(36)  NOT NULL,
    marksObtained    FLOAT         NOT NULL,
    maxMarks         FLOAT         NOT NULL DEFAULT 100,
    marksPercentage  FLOAT         NOT NULL,
    createdAt        DATETIME      NOT NULL,
    updatedAt        DATETIME      NOT NULL
  );

  CREATE INDEX IX_AssessmentMarks_Course_User
    ON AssessmentMarks (courseId, userId);

  CREATE UNIQUE INDEX IX_AssessmentMarks_Assessment_User
    ON AssessmentMarks (assessmentId, userId);

  PRINT 'AssessmentMarks table created.';
END
ELSE
BEGIN
  PRINT 'AssessmentMarks already exists — skipping.';
END
