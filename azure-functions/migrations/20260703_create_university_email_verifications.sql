CREATE TABLE UniversityEmailVerifications (
  id NVARCHAR(36) NOT NULL PRIMARY KEY,
  userId NVARCHAR(36) NOT NULL,
  email NVARCHAR(255) NOT NULL,
  code NVARCHAR(6) NOT NULL,
  codeExpiry DATETIME2 NOT NULL,
  isVerified BIT NOT NULL DEFAULT 0,
  createdAt DATETIME2 NOT NULL DEFAULT GETUTCDATE(),
  CONSTRAINT FK_UniversityEmailVerifications_Users FOREIGN KEY (userId) REFERENCES Users(id)
);

CREATE INDEX IX_UniversityEmailVerifications_email ON UniversityEmailVerifications(email);
CREATE INDEX IX_UniversityEmailVerifications_userId ON UniversityEmailVerifications(userId);
