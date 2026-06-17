const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

// SECURITY: This temporary backend must NEVER run in production
if (process.env.NODE_ENV === 'production') {
  console.error('FATAL: temp-backend.cjs must not run in production. Use Azure Functions instead.');
  process.exit(1);
}

const app = express();
const PORT = 7071;

// Middleware - restrict CORS to local development only
app.use(cors({
  origin: ['http://localhost:3000', 'http://localhost:8080', 'http://127.0.0.1:3000', 'http://127.0.0.1:8080'],
  credentials: true
}));
app.use(express.json());

const fs = require('fs');
const path = require('path');

// Ensure uploads directory exists
const UPLOADS_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Mock database (in-memory for demo)
const users = [];

// In-memory courses store (temp)
const courses = [
  {
    id: 'course-1',
    name: 'Computer Science 101',
    code: 'CS101',
    lecturerName: 'Dr. Smith',
    semester: 'Spring',
    year: 2026,
    targetGrade: 'B',
    currentAverage: 88.5,
    status: 'active',
    notes: 'Seed course for local testing',
    instructor: 'Dr. Smith',
    assessments: [
      { id: 'a1', name: 'Quiz 1', assessmentType: 'quiz', dueDate: '2026-05-20', weight: 20, score: 85, maxScore: 100, submitted: true },
      { id: 'a2', name: 'Midterm', assessmentType: 'exam', dueDate: '2026-06-01', weight: 30, score: 88, maxScore: 100, submitted: false },
      { id: 'a3', name: 'Project', assessmentType: 'project', dueDate: '2026-06-15', weight: 20, score: 92, maxScore: 100, submitted: false }
    ],
    files: []
  }
];

function getTargetScore(targetGrade) {
  const mapping = { 'A+': 95, A: 90, 'B+': 85, B: 75, 'C+': 70, C: 60, D: 50 };
  return mapping[targetGrade] || 75;
}

function calculateCourseGrade(course) {
  if (!course || !Array.isArray(course.assessments)) return 0;
  let totalWeight = 0;
  let weightedSum = 0;
  for (const assessment of course.assessments) {
    if (assessment.score == null || assessment.maxScore == null || assessment.maxScore === 0) continue;
    const weight = Number(assessment.weight) || 0;
    totalWeight += weight;
    weightedSum += ((Number(assessment.score) || 0) / Number(assessment.maxScore)) * weight;
  }
  if (totalWeight === 0) return 0;
  return Math.round((weightedSum / totalWeight) * 100 * 100) / 100;
}

function buildGradeResponse(course) {
  const currentAverage = calculateCourseGrade(course);
  const remainingWeight = course.assessments.reduce((sum, assessment) => sum + (assessment.score == null ? (Number(assessment.weight) || 0) : 0), 0);
  const completedAssessments = course.assessments.filter(assessment => assessment.score != null);
  const weightedAverage = currentAverage;
  const targetScore = getTargetScore(course.targetGrade);
  const projectedFinalGrade = completedAssessments.length > 0 ? Math.min(100, currentAverage + Math.max(0, remainingWeight) * 0.25) : currentAverage;
  const remainingMarks = Math.max(0, 100 - completedAssessments.reduce((sum, assessment) => sum + (Number(assessment.weight) || 0), 0));
  const requiredScoreForTarget = remainingWeight > 0 ? Math.max(0, ((targetScore - currentAverage) * 100) / remainingWeight) : Math.max(0, targetScore - currentAverage);
  const passLikelihood = Math.max(0, Math.min(100, Math.round((projectedFinalGrade || currentAverage) + 5)));

  const assessmentBreakdown = course.assessments.map((assessment) => {
    const marksPercentage = assessment.score != null && assessment.maxScore ? (assessment.score / assessment.maxScore) * 100 : undefined;
    const contributionToGrade = marksPercentage != null ? (marksPercentage * (Number(assessment.weight) || 0)) / 100 : undefined;
    return {
      assessmentId: assessment.id,
      name: assessment.name,
      type: assessment.assessmentType || 'other',
      weight: Number(assessment.weight) || 0,
      marksObtained: assessment.score ?? undefined,
      marksPercentage,
      status: assessment.score != null ? 'graded' : assessment.submitted ? 'submitted' : 'pending',
      contributionToGrade
    };
  });

  const riskFlags = [];
  if (currentAverage < 50) {
    riskFlags.push({ id: uuidv4(), severity: 'critical', riskType: 'below_target', description: 'Current grade is below the pass threshold.' });
  } else if (currentAverage < targetScore) {
    riskFlags.push({ id: uuidv4(), severity: 'medium', riskType: 'below_target', description: 'Current grade is below your target grade.' });
  }

  return {
    course: {
      id: course.id,
      name: course.name,
      code: course.code,
      lecturerName: course.lecturerName,
      semester: course.semester,
      year: course.year,
      targetGrade: course.targetGrade,
      notes: course.notes,
      currentAverage,
      status: course.status,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt
    },
    calculations: {
      summary: {
        currentAverage,
        weightedAverage,
        projectedFinalGrade,
        remainingWeight,
        remainingMarks,
        requiredScoreForTarget,
        passLikelihood
      },
      assessmentBreakdown,
      isOnTrack: currentAverage >= targetScore,
      riskFactors: riskFlags.map(flag => flag.description)
    },
    riskFlags,
    historicalData: [
      {
        snapshotDate: new Date().toISOString(),
        weightedAverage,
        projectedFinalGrade,
        passLikelihood
      }
    ]
  };
}

// Config and helper functions
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('FATAL: JWT_SECRET environment variable is required. Set it in .env before starting.');
  process.exit(1);
}

function generateToken(userId, email) {
  return jwt.sign(
    { userId, email },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

// Routes
app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password are required' });
    }

    // Find user
    const user = users.find(u => u.email === email.toLowerCase());
    
    if (!user) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.passwordHash);
    if (!isValidPassword) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const token = generateToken(user.id, user.email);
    return res.status(200).json({
      success: true,
      data: {
        userId: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        token
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.post('/api/signup', async (req, res) => {
  try {
    const { email, password, firstName, lastName } = req.body;
    
    if (!email || !password || !firstName || !lastName) {
      return res.status(400).json({ success: false, error: 'All fields are required' });
    }

    if (password.length < 8) {
      return res.status(400).json({ success: false, error: 'Password must be at least 8 characters' });
    }

    // Check if user exists
    const existingUser = users.find(u => u.email === email.toLowerCase());
    if (existingUser) {
      return res.status(409).json({ success: false, error: 'Email already exists' });
    }

    // Create user
    const userId = uuidv4();
    const passwordHash = await bcrypt.hash(password, 10);
    
    const newUser = {
      id: userId,
      email: email.toLowerCase(),
      passwordHash,
      firstName: firstName.trim(),
      lastName: lastName.trim()
    };
    
    users.push(newUser);
    
    const token = generateToken(userId, newUser.email);
    
    return res.status(201).json({
      success: true,
      data: {
        userId,
        email: newUser.email,
        firstName: newUser.firstName,
        lastName: newUser.lastName,
        token
      }
    });
  } catch (error) {
    console.error('Signup error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.post('/api/courses', (req, res) => {
  try {
    const { name, code, lecturerName, semester, year, credits, targetGrade, notes } = req.body;
    if (!name || !semester || !year) {
      return res.status(400).json({ success: false, error: 'name, semester, and year are required' });
    }

    const course = {
      id: uuidv4(),
      userId: req.headers['x-user-id'] || 'temp-user',
      name,
      code: code || '',
      lecturerName: lecturerName || '',
      semester,
      year: Number(year),
      credits: credits != null ? Number(credits) : 3,
      targetGrade: targetGrade || 'B',
      currentAverage: 0,
      status: 'active',
      notes: notes || '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      assessments: [],
      files: []
    };

    courses.push(course);

    return res.status(201).json({
      success: true,
      data: {
        id: course.id,
        name: course.name,
        code: course.code,
        lecturerName: course.lecturerName,
        semester: course.semester,
        year: course.year,
        credits: course.credits,
        targetGrade: course.targetGrade,
        notes: course.notes
      }
    });
  } catch (error) {
    console.error('Create course error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.get('/api/auth/me', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Missing or invalid token' });
    }

    const token = authHeader.substring(7);
    
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      
      const user = users.find(u => u.id === decoded.userId);
      if (!user) {
        return res.status(401).json({ success: false, error: 'User not found' });
      }

      return res.status(200).json({
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName
          }
        }
      });
    } catch (jwtError) {
      return res.status(401).json({ success: false, error: 'Invalid token' });
    }
  } catch (error) {
    console.error('Auth me error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Gamification endpoint - CRITICAL for dashboard
app.get('/api/gamification/state', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Missing or invalid token' });
    }

    const today = new Date().toISOString().split('T')[0];
    
    return res.status(200).json({
      success: true,
      data: {
        xp: 0,
        streak: 0,
        longestStreak: 0,
        lastStudyDate: null,
        lastDailyLoginDate: today,
        quests: [
          { id: 'q1', title: 'Study for 25 minutes', xpReward: 25, completed: false },
          { id: 'q2', title: 'Review yesterday\'s notes', xpReward: 25, completed: false },
          { id: 'q3', title: 'Plan tomorrow\'s study session', xpReward: 25, completed: false },
          { id: 'q4', title: 'Summarize one lecture', xpReward: 25, completed: false }
        ],
        questsLastReset: today,
        activityLog: [],
        totalSessions: 0
      }
    });
  } catch (error) {
    console.error('Gamification error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Profile endpoint
app.get('/api/profile', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Missing or invalid token' });
    }

    const token = authHeader.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = users.find(u => u.id === decoded.userId);

    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }

    return res.status(200).json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        studyField: 'Computer Science',
        studyYear: 'Year 2',
        studyChallenge: 'Time management',
        university: 'Demo University',
        preferredStudyTime: 'Evening'
      }
    });
  } catch (error) {
    console.error('Profile error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Chat endpoints
app.get('/api/chat/conversations', (req, res) => {
  try {
    // Return empty conversations list for now
    return res.status(200).json({
      success: true,
      data: []
    });
  } catch (error) {
    console.error('Chat conversations error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.get('/api/chat/messages', (req, res) => {
  try {
    const { conversationId } = req.query;
    // Return empty messages for conversation
    return res.status(200).json({
      success: true,
      data: []
    });
  } catch (error) {
    console.error('Chat messages error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.post('/api/chat/send', (req, res) => {
  try {
    const { message, sources } = req.body;
    
    // Return a mock AI response
    const mockResponse = {
      conversationId: uuidv4(),
      message: `Great question! Here's what I think about "${message}": This is a demo response from the temporary backend. In production, this would be powered by Azure OpenAI.`,
      sources: sources || [],
      timestamp: new Date().toISOString()
    };

    return res.status(200).json({
      success: true,
      data: mockResponse
    });
  } catch (error) {
    console.error('Chat send error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Courses and grades endpoints
app.get('/api/courses', (req, res) => {
  try {
    // Return current in-memory course data
    const result = courses.map(c => {
      return {
        id: c.id,
        name: c.name,
        code: c.code,
        instructor: c.instructor,
        currentGrade: calculateCourseGrade(c),
        targetGrade: 90
      };
    });
    return res.status(200).json({ success: true, data: result });
  } catch (error) {
    console.error('Courses error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.get('/api/courses/:courseId/grades', (req, res) => {
  try {
    const { courseId } = req.params;
    const course = courses.find(c => c.id === courseId);
    if (!course) return res.status(404).json({ success: false, error: 'Course not found' });

    return res.status(200).json({ success: true, data: buildGradeResponse(course) });
  } catch (error) {
    console.error('Grades error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.get('/api/courses/:courseId/assessments', (req, res) => {
  try {
    const { courseId } = req.params;
    const course = courses.find(c => c.id === courseId);
    if (!course) return res.status(404).json({ success: false, error: 'Course not found' });

    return res.status(200).json({ success: true, data: { courseId, assessments: course.assessments } });
  } catch (error) {
    console.error('Assessments error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.post('/api/courses/upload-outline', (req, res) => {
  try {
    // Mock response for course outline upload
    return res.status(200).json({
      success: true,
      message: 'Course outline processed',
      data: {
        courseId: uuidv4(),
        topicsIdentified: 5,
        assessmentsFound: 3
      }
    });
  } catch (error) {
    console.error('Upload outline error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Upload a file for a course (base64 payload)
app.post('/api/courses/:courseId/files', (req, res) => {
  try {
    const { courseId } = req.params;
    const { fileName, contentBase64 } = req.body;
    if (!fileName || !contentBase64) return res.status(400).json({ success: false, error: 'fileName and contentBase64 required' });

    const course = courses.find(c => c.id === courseId);
    if (!course) return res.status(404).json({ success: false, error: 'Course not found' });

    const fileId = uuidv4();
    const safeName = fileName.replace(/[^a-z0-9_.-]/gi, '_');
    const storePath = path.join(UPLOADS_DIR, `${fileId}_${safeName}`);
    const buffer = Buffer.from(contentBase64, 'base64');
    fs.writeFileSync(storePath, buffer);

    const fileRecord = { id: fileId, fileName: safeName, path: storePath, uploadedAt: new Date().toISOString() };
    course.files.push(fileRecord);

    return res.status(201).json({ success: true, data: fileRecord });
  } catch (error) {
    console.error('Upload file error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// List files for a course
app.get('/api/courses/:courseId/files', (req, res) => {
  try {
    const { courseId } = req.params;
    const course = courses.find(c => c.id === courseId);
    if (!course) return res.status(404).json({ success: false, error: 'Course not found' });
    return res.status(200).json({ success: true, data: course.files });
  } catch (error) {
    console.error('List files error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Download a file by id
app.get('/api/courses/:courseId/files/:fileId', (req, res) => {
  try {
    const { courseId, fileId } = req.params;
    const course = courses.find(c => c.id === courseId);
    if (!course) return res.status(404).json({ success: false, error: 'Course not found' });
    const file = course.files.find(f => f.id === fileId);
    if (!file) return res.status(404).json({ success: false, error: 'File not found' });
    return res.download(file.path, file.fileName);
  } catch (error) {
    console.error('Download file error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Create a new assessment for a course
app.post('/api/courses/:courseId/assessments', (req, res) => {
  try {
    const { courseId } = req.params;
    const { name, assessmentType, dueDate, weight, totalMarks, description } = req.body;
    if (!name || weight == null) return res.status(400).json({ success: false, error: 'name and weight are required' });

    const course = courses.find(c => c.id === courseId);
    if (!course) return res.status(404).json({ success: false, error: 'Course not found' });

    const assessment = { id: uuidv4(), name, assessmentType: assessmentType || 'other', dueDate: dueDate || null, weight: Number(weight), score: null, maxScore: totalMarks || 100, description: description || '', submitted: false, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    course.assessments.push(assessment);

    return res.status(201).json({ success: true, data: assessment });
  } catch (error) {
    console.error('Create assessment error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Update an assessment grade (score) and recalculate course grade
app.put('/api/courses/:courseId/assessments/:assessmentId/grade', (req, res) => {
  try {
    const { courseId, assessmentId } = req.params;
    const { score, maxScore } = req.body;
    if (score == null) return res.status(400).json({ success: false, error: 'score is required' });

    const course = courses.find(c => c.id === courseId);
    if (!course) return res.status(404).json({ success: false, error: 'Course not found' });

    const assessment = course.assessments.find(a => a.id === assessmentId);
    if (!assessment) return res.status(404).json({ success: false, error: 'Assessment not found' });

    assessment.score = Number(score);
    if (maxScore != null) assessment.maxScore = Number(maxScore);
    assessment.submitted = true;
    assessment.updatedAt = new Date().toISOString();

    const currentGrade = calculateCourseGrade(course);

    return res.status(200).json({ success: true, data: { assessment, currentGrade } });
  } catch (error) {
    console.error('Update grade error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

// Helper to calculate weighted course grade (returns 0-100)
function calculateCourseGrade(course) {
  if (!course || !Array.isArray(course.assessments)) return 0;
  let totalWeight = 0;
  let weightedSum = 0;
  for (const a of course.assessments) {
    if (a.score == null || a.maxScore == null) continue;
    totalWeight += a.weight;
    const fraction = a.maxScore > 0 ? (a.score / a.maxScore) : 0;
    weightedSum += fraction * a.weight;
  }
  if (totalWeight === 0) return 0;
  const normalized = weightedSum / totalWeight; // 0..1
  return Math.round(normalized * 100 * 100) / 100; // two decimals
}

function buildGradeResponse(course) {
  const currentAverage = calculateCourseGrade(course);
  const remainingWeight = course.assessments.reduce((sum, assessment) => sum + (assessment.score == null ? (Number(assessment.weight) || 0) : 0), 0);
  const completedAssessments = course.assessments.filter(assessment => assessment.score != null);
  const targetScore = getTargetScore(course.targetGrade);
  const weightedAverage = currentAverage;
  const projectedFinalGrade = completedAssessments.length > 0 ? Math.min(100, currentAverage + Math.max(0, remainingWeight) * 0.25) : currentAverage;
  const remainingMarks = Math.max(0, 100 - completedAssessments.reduce((sum, assessment) => sum + (Number(assessment.weight) || 0), 0));
  const requiredScoreForTarget = remainingWeight > 0 ? Math.max(0, ((targetScore - currentAverage) * 100) / remainingWeight) : Math.max(0, targetScore - currentAverage);
  const passLikelihood = Math.max(0, Math.min(100, Math.round((projectedFinalGrade || currentAverage) + 5)));

  const assessmentBreakdown = course.assessments.map((assessment) => {
    const marksPercentage = assessment.score != null && assessment.maxScore ? (assessment.score / assessment.maxScore) * 100 : undefined;
    const contributionToGrade = marksPercentage != null ? (marksPercentage * (Number(assessment.weight) || 0)) / 100 : undefined;
    return {
      assessmentId: assessment.id,
      name: assessment.name,
      type: assessment.assessmentType || 'other',
      weight: Number(assessment.weight) || 0,
      marksObtained: assessment.score ?? undefined,
      marksPercentage,
      status: assessment.score != null ? 'graded' : assessment.submitted ? 'submitted' : 'pending',
      contributionToGrade
    };
  });

  const riskFlags = [];
  if (currentAverage < 50) {
    riskFlags.push({ id: uuidv4(), severity: 'critical', riskType: 'below_target', description: 'Current grade is below the pass threshold.' });
  } else if (currentAverage < targetScore) {
    riskFlags.push({ id: uuidv4(), severity: 'medium', riskType: 'below_target', description: 'Current grade is below your target grade.' });
  }

  return {
    course: {
      id: course.id,
      name: course.name,
      code: course.code,
      lecturerName: course.lecturerName,
      semester: course.semester,
      year: course.year,
      targetGrade: course.targetGrade,
      notes: course.notes,
      currentAverage,
      status: course.status,
      createdAt: course.createdAt,
      updatedAt: course.updatedAt
    },
    calculations: {
      summary: {
        currentAverage,
        weightedAverage,
        projectedFinalGrade,
        remainingWeight,
        remainingMarks,
        requiredScoreForTarget,
        passLikelihood
      },
      assessmentBreakdown,
      isOnTrack: currentAverage >= targetScore,
      riskFactors: riskFlags.map(flag => flag.description)
    },
    riskFlags,
    historicalData: [
      {
        snapshotDate: new Date().toISOString(),
        weightedAverage,
        projectedFinalGrade,
        passLikelihood
      }
    ]
  };
}

app.get('/api/test', (req, res) => {
  return res.status(200).json({
    success: true,
    message: 'Backend is working!',
    timestamp: new Date().toISOString()
  });
});

// OAuth start endpoint (demo): builds a demo user and redirects back with token
app.get('/api/oauth/:provider/start', (req, res) => {
  try {
    const { provider } = req.params;
    const redirectTo = req.query.redirectTo || req.query.redirect_uri || `${process.env.VITE_APP_URL || 'http://localhost:8080'}/oauth-callback`;

    // Create or find a demo user for this provider
    const email = `${provider}_user@demo.local`;
    let user = users.find(u => u.email === email);
    if (!user) {
      const id = uuidv4();
      user = { id, email, firstName: provider.charAt(0).toUpperCase() + provider.slice(1), lastName: 'User' };
      users.push(user);
    }

    const token = generateToken(user.id, user.email);

    try {
      const url = new URL(redirectTo);
      url.searchParams.set('token', token);
      return res.redirect(url.toString());
    } catch (urlErr) {
      // If redirectTo isn't a full URL, send JSON with token
      return res.status(200).json({ success: true, data: { token, provider } });
    }
  } catch (error) {
    console.error('OAuth start error:', error);
    return res.status(500).json({ success: false, error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Temporary backend running on http://localhost:${PORT}`);
  console.log('📝 This is a demo backend for testing purposes');
  console.log('✅ Added endpoints: profile, chat, courses, grades');
  console.log('🔧 Login: Any email/password will work');
  console.log('🔧 Signup: Create new accounts');
});
