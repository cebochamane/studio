-- ============================================================
-- Migration 002: Add Foreign Key Constraints & LinkTokens Table
-- ============================================================
-- PRECONDITION: Database must have been initialised with migration-001
--   (which uses NVARCHAR(36) for all userId columns). If the DB was set up
--   from schema.sql (NVARCHAR(255) columns), the FK additions will be
--   skipped and a warning is printed instead — fix the column types first.
--
-- Run idempotently: all additions are guarded with IF NOT EXISTS checks.
-- ============================================================

-- ── Preflight check ──────────────────────────────────────────────────────────
-- Abort gracefully if Lectures.userId is the wrong type (NVARCHAR(255))
IF EXISTS (
    SELECT 1
    FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Lectures'
      AND COLUMN_NAME = 'userId'
      AND CHARACTER_MAXIMUM_LENGTH = 255
)
BEGIN
    RAISERROR(
        'Migration-002 SKIPPED: Lectures.userId is NVARCHAR(255) — run migration-001 first to align column types to NVARCHAR(36) before adding FK constraints.',
        16, 1
    );
    RETURN;
END;

-- ── LinkTokens table (missing from schema.sql, referenced in oauth handler) ──
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'LinkTokens')
BEGIN
    CREATE TABLE LinkTokens (
        id          NVARCHAR(36)  NOT NULL DEFAULT NEWID() PRIMARY KEY,
        token       NVARCHAR(512) NOT NULL UNIQUE,
        userId      NVARCHAR(36)  NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        expiresAt   DATETIME2     NOT NULL,
        createdAt   DATETIME2     NOT NULL DEFAULT GETUTCDATE()
    );
    CREATE INDEX idx_linktokens_token    ON LinkTokens(token);
    CREATE INDEX idx_linktokens_expiresAt ON LinkTokens(expiresAt);
    PRINT 'Created LinkTokens table';
END;

-- ── Lectures.userId FK ────────────────────────────────────────────────────────
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_NAME = 'FK_Lectures_userId'
)
BEGIN
    ALTER TABLE Lectures
        ADD CONSTRAINT FK_Lectures_userId
        FOREIGN KEY (userId) REFERENCES Users(id);
    PRINT 'Added FK_Lectures_userId';
END;

-- ── Notes.userId FK ───────────────────────────────────────────────────────────
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_NAME = 'FK_Notes_userId'
)
BEGIN
    ALTER TABLE Notes
        ADD CONSTRAINT FK_Notes_userId
        FOREIGN KEY (userId) REFERENCES Users(id);
    PRINT 'Added FK_Notes_userId';
END;

-- ── Sources.userId FK ─────────────────────────────────────────────────────────
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_NAME = 'FK_Sources_userId'
)
BEGIN
    ALTER TABLE Sources
        ADD CONSTRAINT FK_Sources_userId
        FOREIGN KEY (userId) REFERENCES Users(id);
    PRINT 'Added FK_Sources_userId';
END;

-- ── Flashcards.userId FK ──────────────────────────────────────────────────────
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_NAME = 'FK_Flashcards_userId'
)
BEGIN
    ALTER TABLE Flashcards
        ADD CONSTRAINT FK_Flashcards_userId
        FOREIGN KEY (userId) REFERENCES Users(id);
    PRINT 'Added FK_Flashcards_userId';
END;

-- ── Podcasts.userId FK ────────────────────────────────────────────────────────
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_NAME = 'FK_Podcasts_userId'
)
BEGIN
    ALTER TABLE Podcasts
        ADD CONSTRAINT FK_Podcasts_userId
        FOREIGN KEY (userId) REFERENCES Users(id);
    PRINT 'Added FK_Podcasts_userId';
END;

PRINT 'Migration-002 complete.';
