-- Create TwoFASettings table for storing TOTP configuration
CREATE TABLE TwoFASettings (
    id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
    userId UNIQUEIDENTIFIER NOT NULL,
    enabled BIT NOT NULL DEFAULT 0,
    secret NVARCHAR(MAX) NULL, -- Encrypted TOTP secret
    backupCodes NVARCHAR(MAX) NULL, -- JSON array of encrypted backup codes
    lastVerified DATETIME2 NULL,
    createdAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    updatedAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
    FOREIGN KEY (userId) REFERENCES Users(id) ON DELETE CASCADE,
    CONSTRAINT UQ_TwoFA_UserId UNIQUE (userId)
);

-- Create index for quick lookups
CREATE INDEX IX_TwoFASettings_UserId ON TwoFASettings(userId);
CREATE INDEX IX_TwoFASettings_Enabled ON TwoFASettings(enabled, userId);
