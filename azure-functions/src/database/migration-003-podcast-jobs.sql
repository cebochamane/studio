-- migration-003: Add async pipeline columns to Podcasts table
-- Safe to run multiple times (IF NOT EXISTS guards on every column).
--
-- status        : queued | processing | complete | failed
--                 NULL = legacy synchronous podcast (audioUrl already present)
-- stage         : ingest | draft | factcheck | synthesize  (current active stage)
-- checkpoint    : JSON {"ingest":string, "draft":string, "factcheck":string}
--                 Persisted after each stage so a restarted worker can resume.
-- processingError : human-readable error message when status = 'failed'
-- sourceIds     : JSON array of Sources.id values used as input for this job

IF NOT EXISTS (
  SELECT 1 FROM sys.columns
  WHERE object_id = OBJECT_ID(N'Podcasts') AND name = N'status'
)
  ALTER TABLE Podcasts ADD status NVARCHAR(20) NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.columns
  WHERE object_id = OBJECT_ID(N'Podcasts') AND name = N'stage'
)
  ALTER TABLE Podcasts ADD stage NVARCHAR(20) NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.columns
  WHERE object_id = OBJECT_ID(N'Podcasts') AND name = N'checkpoint'
)
  ALTER TABLE Podcasts ADD checkpoint NVARCHAR(MAX) NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.columns
  WHERE object_id = OBJECT_ID(N'Podcasts') AND name = N'processingError'
)
  ALTER TABLE Podcasts ADD processingError NVARCHAR(MAX) NULL;

IF NOT EXISTS (
  SELECT 1 FROM sys.columns
  WHERE object_id = OBJECT_ID(N'Podcasts') AND name = N'sourceIds'
)
  ALTER TABLE Podcasts ADD sourceIds NVARCHAR(MAX) NULL;
