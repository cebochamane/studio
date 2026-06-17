-- Wave 2: Grade Intelligence System - Course tracking and academic forecasting

-- Courses table: Core course structure
IF OBJECT_ID('Courses', 'U') IS NULL
BEGIN
    CREATE TABLE Courses (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        name NVARCHAR(255) NOT NULL,
        code NVARCHAR(50),
        lecturerName NVARCHAR(255),
        semester NVARCHAR(50) NOT NULL,
        year INT NOT NULL,
        credits INT,
        targetGrade NVARCHAR(5),
        currentAverage DECIMAL(5, 2) DEFAULT 0,
        status NVARCHAR(30) NOT NULL DEFAULT 'active',
        notes NVARCHAR(MAX),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_courses_userId ON Courses(userId);
    CREATE INDEX idx_courses_semester ON Courses(semester, year);
    CREATE INDEX idx_courses_status ON Courses(status);
END;

-- Course assessments: Individual assessment items
IF OBJECT_ID('CourseAssessments', 'U') IS NULL
BEGIN
    CREATE TABLE CourseAssessments (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        courseId UNIQUEIDENTIFIER NOT NULL REFERENCES Courses(id) ON DELETE CASCADE,
        name NVARCHAR(255) NOT NULL,
        assessmentType NVARCHAR(100) NOT NULL,  -- exam, assignment, quiz, project, practical, etc.
        weight DECIMAL(5, 2) NOT NULL,  -- 0-100
        dueDate DATE,
        totalMarks DECIMAL(8, 2),
        description NVARCHAR(MAX),
        status NVARCHAR(30) NOT NULL DEFAULT 'pending',  -- pending, submitted, graded
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_courseAssessments_courseId ON CourseAssessments(courseId);
    CREATE INDEX idx_courseAssessments_dueDate ON CourseAssessments(dueDate);
    CREATE INDEX idx_courseAssessments_status ON CourseAssessments(status);
END;

-- Assessment marks: Student marks for assessments
IF OBJECT_ID('AssessmentMarks', 'U') IS NULL
BEGIN
    CREATE TABLE AssessmentMarks (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        assessmentId UNIQUEIDENTIFIER NOT NULL REFERENCES CourseAssessments(id) ON DELETE CASCADE,
        courseId UNIQUEIDENTIFIER NOT NULL REFERENCES Courses(id) ON DELETE CASCADE,
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        marksObtained DECIMAL(8, 2),
        marksPercentage DECIMAL(5, 2),
        feedback NVARCHAR(MAX),
        submittedAt DATETIME2,
        recordedAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE(),
        CONSTRAINT uq_assessmentMark UNIQUE (assessmentId, userId)
    );

    CREATE INDEX idx_assessmentMarks_userId ON AssessmentMarks(userId);
    CREATE INDEX idx_assessmentMarks_courseId ON AssessmentMarks(courseId);
    CREATE INDEX idx_assessmentMarks_assessmentId ON AssessmentMarks(assessmentId);
END;

-- Semester targets: Targets for each semester
IF OBJECT_ID('SemesterTargets', 'U') IS NULL
BEGIN
    CREATE TABLE SemesterTargets (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        semester NVARCHAR(50) NOT NULL,
        year INT NOT NULL,
        targetGPA DECIMAL(4, 2),
        targetAverage DECIMAL(5, 2),
        description NVARCHAR(MAX),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE(),
        CONSTRAINT uq_semesterTarget UNIQUE (userId, semester, year)
    );

    CREATE INDEX idx_semesterTargets_userId ON SemesterTargets(userId);
END;

-- Course outline metadata: For tracking uploaded/imported outlines
IF OBJECT_ID('CourseOutlines', 'U') IS NULL
BEGIN
    CREATE TABLE CourseOutlines (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        courseId UNIQUEIDENTIFIER NOT NULL UNIQUE REFERENCES Courses(id) ON DELETE CASCADE,
        sourceType NVARCHAR(50) NOT NULL,  -- manual, pdf_upload, image_upload, text_input
        sourceFileName NVARCHAR(255),
        sourceUrl NVARCHAR(MAX),
        blobStorageUrl NVARCHAR(MAX),
        parsedJson NVARCHAR(MAX),  -- Extracted structured data
        parseStatus NVARCHAR(30) NOT NULL DEFAULT 'pending',  -- pending, parsed, failed
        parseError NVARCHAR(MAX),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_courseOutlines_courseId ON CourseOutlines(courseId);
END;

-- Risk flags: Detected academic risks
IF OBJECT_ID('GradeRiskFlags', 'U') IS NULL
BEGIN
    CREATE TABLE GradeRiskFlags (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        courseId UNIQUEIDENTIFIER NOT NULL REFERENCES Courses(id) ON DELETE CASCADE,
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        riskType NVARCHAR(100) NOT NULL,  -- below_target, impossible_target, weak_area, failing_trajectory, etc.
        severity NVARCHAR(30) NOT NULL DEFAULT 'medium',  -- low, medium, high, critical
        currentValue DECIMAL(5, 2),
        targetValue DECIMAL(5, 2),
        requiredValue DECIMAL(5, 2),
        description NVARCHAR(MAX),
        resolved BIT NOT NULL DEFAULT 0,
        createdAt DATETIME2 DEFAULT GETDATE(),
        resolvedAt DATETIME2 NULL
    );

    CREATE INDEX idx_gradeRiskFlags_userId ON GradeRiskFlags(userId);
    CREATE INDEX idx_gradeRiskFlags_courseId ON GradeRiskFlags(courseId);
    CREATE INDEX idx_gradeRiskFlags_resolved ON GradeRiskFlags(resolved);
END;

-- Academic advice: AI-generated study recommendations
IF OBJECT_ID('AcademicAdvice', 'U') IS NULL
BEGIN
    CREATE TABLE AcademicAdvice (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        courseId UNIQUEIDENTIFIER REFERENCES Courses(id) ON DELETE CASCADE,
        adviceType NVARCHAR(100) NOT NULL,  -- priority_recommendation, weak_area_focus, study_strategy, etc.
        priority INT,  -- 1 = highest
        title NVARCHAR(255) NOT NULL,
        content NVARCHAR(MAX) NOT NULL,
        actionItems NVARCHAR(MAX),  -- JSON array of action items
        dismissed BIT NOT NULL DEFAULT 0,
        generatedAt DATETIME2 DEFAULT GETDATE(),
        createdAt DATETIME2 DEFAULT GETDATE(),
        updatedAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_academicAdvice_userId ON AcademicAdvice(userId);
    CREATE INDEX idx_academicAdvice_courseId ON AcademicAdvice(courseId);
    CREATE INDEX idx_academicAdvice_dismissed ON AcademicAdvice(dismissed);
END;

-- Grade notifications: Triggered alerts and reminders
IF OBJECT_ID('GradeNotifications', 'U') IS NULL
BEGIN
    CREATE TABLE GradeNotifications (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        courseId UNIQUEIDENTIFIER REFERENCES Courses(id) ON DELETE CASCADE,
        assessmentId UNIQUEIDENTIFIER REFERENCES CourseAssessments(id) ON DELETE SET NULL,
        notificationType NVARCHAR(100) NOT NULL,  -- low_grade_alert, upcoming_assessment, target_risk, mark_released, etc.
        title NVARCHAR(255) NOT NULL,
        message NVARCHAR(MAX) NOT NULL,
        severity NVARCHAR(30) NOT NULL DEFAULT 'info',  -- info, warning, critical
        isRead BIT NOT NULL DEFAULT 0,
        actionUrl NVARCHAR(MAX),
        triggeredAt DATETIME2 DEFAULT GETDATE(),
        readAt DATETIME2 NULL,
        createdAt DATETIME2 DEFAULT GETDATE()
    );

    CREATE INDEX idx_gradeNotifications_userId ON GradeNotifications(userId);
    CREATE INDEX idx_gradeNotifications_isRead ON GradeNotifications(isRead);
    CREATE INDEX idx_gradeNotifications_triggeredAt ON GradeNotifications(triggeredAt);
END;

-- Grade performance snapshots: Historical tracking for charts
IF OBJECT_ID('GradeSnapshots', 'U') IS NULL
BEGIN
    CREATE TABLE GradeSnapshots (
        id UNIQUEIDENTIFIER PRIMARY KEY DEFAULT NEWID(),
        userId UNIQUEIDENTIFIER NOT NULL REFERENCES Users(id) ON DELETE CASCADE,
        courseId UNIQUEIDENTIFIER NOT NULL REFERENCES Courses(id) ON DELETE CASCADE,
        snapshotDate DATE NOT NULL,
        currentAverage DECIMAL(5, 2),
        weightedAverage DECIMAL(5, 2),
        projectedFinalGrade DECIMAL(5, 2),
        remainingWeight DECIMAL(5, 2),
        passLikelihood DECIMAL(5, 2),
        createdAt DATETIME2 DEFAULT GETDATE(),
        CONSTRAINT uq_gradeSnapshot UNIQUE (courseId, snapshotDate)
    );

    CREATE INDEX idx_gradeSnapshots_userId ON GradeSnapshots(userId);
    CREATE INDEX idx_gradeSnapshots_courseId ON GradeSnapshots(courseId);
    CREATE INDEX idx_gradeSnapshots_snapshotDate ON GradeSnapshots(snapshotDate);
END;
