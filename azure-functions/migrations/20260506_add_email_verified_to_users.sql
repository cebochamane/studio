-- Migration: Add emailVerified to Users for email verification flow
-- Safe to run on existing databases.

IF COL_LENGTH('Users', 'emailVerified') IS NULL
BEGIN
    ALTER TABLE Users
    ADD emailVerified BIT NOT NULL CONSTRAINT DF_Users_emailVerified DEFAULT (0);

    PRINT 'Added Users.emailVerified column';
END
ELSE
BEGIN
    PRINT 'Users.emailVerified column already exists';
END