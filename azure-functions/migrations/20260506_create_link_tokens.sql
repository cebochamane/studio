-- Migration: Create LinkTokens table for social account linking
-- Run this against your database before deploying the new OAuth linking feature.

CREATE TABLE IF NOT EXISTS LinkTokens (
  id NVARCHAR(36) PRIMARY KEY,
  token NVARCHAR(36) NOT NULL UNIQUE,
  userId NVARCHAR(36) NOT NULL,
  expiresAt DATETIMEOFFSET NOT NULL,
  createdAt DATETIMEOFFSET NOT NULL
);

CREATE INDEX IF NOT EXISTS IDX_LinkTokens_userId ON LinkTokens(userId);
