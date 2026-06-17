-- Wave 4: Leitner Flashcard System - Transform from SM-2 to Leitner boxes
-- Implements 6-box spaced repetition system with specific intervals

-- Flashcard decks for organizing cards by subject/topic
IF OBJECT_ID('FlashcardDecks', 'U') IS NULL
BEGIN
    CREATE TABLE FlashcardDecks (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        name NVARCHAR(200) NOT NULL,
        description NVARCHAR(MAX),
        color NVARCHAR(7), -- hex color code
        isDefault BIT NOT NULL DEFAULT 0,
        cardCount INT NOT NULL DEFAULT 0,
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_flashcardDecks_userId ON FlashcardDecks(userId);
    CREATE INDEX idx_flashcardDecks_isDefault ON FlashcardDecks(userId, isDefault);
END;

-- Leitner spaced repetition state
IF OBJECT_ID('LeitnerState', 'U') IS NULL
BEGIN
    CREATE TABLE LeitnerState (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        flashcardId NVARCHAR(255) NOT NULL REFERENCES Flashcards(id) ON DELETE CASCADE,
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        currentBox INT NOT NULL DEFAULT 1, -- 1-6
        confidenceScore DECIMAL(3,2) NOT NULL DEFAULT 2.5, -- 1-5 scale
        lastReviewDate DATETIME2,
        nextReviewDate DATETIME2 NOT NULL,
        reviewCount INT NOT NULL DEFAULT 0,
        successCount INT NOT NULL DEFAULT 0,
        failureCount INT NOT NULL DEFAULT 0,
        streak INT NOT NULL DEFAULT 0, -- consecutive correct reviews
        longestStreak INT NOT NULL DEFAULT 0,
        easeFactor DECIMAL(4,2) NOT NULL DEFAULT 2.5,
        masteryLevel NVARCHAR(20) NOT NULL DEFAULT 'new', -- new, learning, review, mature
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE(),
        CONSTRAINT uq_leitnerState UNIQUE (flashcardId, userId)
    );

    CREATE INDEX idx_leitnerState_userId ON LeitnerState(userId);
    CREATE INDEX idx_leitnerState_nextReviewDate ON LeitnerState(nextReviewDate);
    CREATE INDEX idx_leitnerState_currentBox ON LeitnerState(currentBox);
    CREATE INDEX idx_leitnerState_masteryLevel ON LeitnerState(masteryLevel);
END;

-- Flashcard review history for analytics
IF OBJECT_ID('FlashcardReviews', 'U') IS NULL
BEGIN
    CREATE TABLE FlashcardReviews (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        flashcardId NVARCHAR(255) NOT NULL REFERENCES Flashcards(id) ON DELETE CASCADE,
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        previousBox INT NOT NULL,
        newBox INT NOT NULL,
        confidence INT NOT NULL, -- 1-5: Again, Hard, Good, Easy, Very Easy
        responseTimeMs INT, -- time taken to answer
        wasCorrect BIT NOT NULL,
        reviewDate DATETIME2 DEFAULT GETDATE(),
        notes NVARCHAR(MAX)
    );

    CREATE INDEX idx_flashcardReviews_userId ON FlashcardReviews(userId);
    CREATE INDEX idx_flashcardReviews_flashcardId ON FlashcardReviews(flashcardId);
    CREATE INDEX idx_flashcardReviews_reviewDate ON FlashcardReviews(reviewDate);
END;

-- Flashcard analytics and retention metrics
IF OBJECT_ID('FlashcardAnalytics', 'U') IS NULL
BEGIN
    CREATE TABLE FlashcardAnalytics (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        deckId UNIQUEIDENTIFIER REFERENCES FlashcardDecks(id) ON DELETE CASCADE,
        date DATE NOT NULL,
        cardsReviewed INT NOT NULL DEFAULT 0,
        correctReviews INT NOT NULL DEFAULT 0,
        incorrectReviews INT NOT NULL DEFAULT 0,
        averageConfidence DECIMAL(4,2),
        totalResponseTimeMs INT NOT NULL DEFAULT 0,
        averageResponseTimeMs INT NOT NULL DEFAULT 0,
        newCards INT NOT NULL DEFAULT 0,
        cardsGraduated INT NOT NULL DEFAULT 0, -- moved to Box 6
        retentionRate DECIMAL(5,2), -- percentage of correct reviews
        createdAt DATETIME2 DEFAULT GETDATE(),
        CONSTRAINT uq_flashcardAnalytics UNIQUE (userId, deckId, date)
    );

    CREATE INDEX idx_flashcardAnalytics_userId ON FlashcardAnalytics(userId);
    CREATE INDEX idx_flashcardAnalytics_date ON FlashcardAnalytics(date);
    CREATE INDEX idx_flashcardAnalytics_deckId ON FlashcardAnalytics(deckId);
END;

-- Update existing Flashcards table to support Leitner
IF COL_LENGTH('Flashcards', 'deckId') IS NULL
BEGIN
    ALTER TABLE Flashcards ADD deckId UNIQUEIDENTIFIER NULL REFERENCES FlashcardDecks(id) ON DELETE SET NULL;
END;

IF COL_LENGTH('Flashcards', 'difficulty') IS NULL
BEGIN
    ALTER TABLE Flashcards ADD difficulty NVARCHAR(20) NOT NULL DEFAULT 'medium';
END;

IF COL_LENGTH('Flashcards', 'tags') IS NULL
BEGIN
    ALTER TABLE Flashcards ADD tags NVARCHAR(MAX);
END;

-- Migrate existing flashcards to Leitner system
IF EXISTS (SELECT 1 FROM Flashcards) AND NOT EXISTS (SELECT 1 FROM LeitnerState)
BEGIN
    -- Create default deck for each user
    INSERT INTO FlashcardDecks (id, userId, name, isDefault, cardCount)
    SELECT 
        NEWID() as id,
        userId as userId,
        'Default Deck' as name,
        1 as isDefault,
        COUNT(*) as cardCount
    FROM Flashcards
    GROUP BY userId;

    -- Initialize Leitner state for existing cards
    INSERT INTO LeitnerState (
        flashcardId, userId, currentBox, confidenceScore, nextReviewDate,
        reviewCount, successCount, failureCount, easeFactor, masteryLevel
    )
    SELECT 
        f.id as flashcardId,
        f.userId as userId,
        CASE 
            WHEN f.reviewCount = 0 THEN 1
            WHEN f.interval <= 3 THEN 2
            WHEN f.interval <= 7 THEN 3
            WHEN f.interval <= 14 THEN 4
            WHEN f.interval <= 30 THEN 5
            ELSE 6
        END as currentBox,
        f.easeFactor as confidenceScore,
        f.nextReviewDate as nextReviewDate,
        f.reviewCount as reviewCount,
        CASE WHEN f.reviewCount > 0 THEN FLOOR(f.reviewCount * 0.7) ELSE 0 END as successCount,
        CASE WHEN f.reviewCount > 0 THEN FLOOR(f.reviewCount * 0.3) ELSE 0 END as failureCount,
        f.easeFactor as easeFactor,
        CASE 
            WHEN f.reviewCount = 0 THEN 'new'
            WHEN f.reviewCount < 5 THEN 'learning'
            WHEN f.reviewCount < 15 THEN 'review'
            ELSE 'mature'
        END as masteryLevel
    FROM Flashcards f;

    -- Update flashcards with default deck
    UPDATE f
    SET deckId = d.id
    FROM Flashcards f
    INNER JOIN FlashcardDecks d ON f.userId = d.userId AND d.isDefault = 1;
END;

-- Remove old SM-2 columns (keep for backward compatibility during migration)
-- IF COL_LENGTH('Flashcards', 'interval') IS NOT NULL
-- BEGIN
--     ALTER TABLE Flashcards DROP COLUMN interval;
-- END;

-- IF COL_LENGTH('Flashcards', 'easeFactor') IS NOT NULL
-- BEGIN
--     ALTER TABLE Flashcards DROP COLUMN easeFactor;
-- END;

-- IF COL_LENGTH('Flashcards', 'nextReviewDate') IS NOT NULL
-- BEGIN
--     ALTER TABLE Flashcards DROP COLUMN nextReviewDate;
-- END;

-- IF COL_LENGTH('Flashcards', 'reviewCount') IS NOT NULL
-- BEGIN
--     ALTER TABLE Flashcards DROP COLUMN reviewCount;
-- END;

-- IF COL_LENGTH('Flashcards', 'lastReviewDate') IS NOT NULL
-- BEGIN
--     ALTER TABLE Flashcards DROP COLUMN lastReviewDate;
-- END;
