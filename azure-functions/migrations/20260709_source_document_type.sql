-- Add documentType column to Sources for AI-detected document classification
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'Sources' AND COLUMN_NAME = 'documentType')
BEGIN
    ALTER TABLE Sources ADD documentType NVARCHAR(50) NULL;
END
