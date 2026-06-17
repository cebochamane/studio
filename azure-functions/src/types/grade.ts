// Wave 2: Grade Intelligence System - Type definitions
// Backend models for course tracking, grade calculation, and forecasting

export interface Course {
  id: string;
  userId: string;
  name: string;
  code?: string;
  lecturerName?: string;
  semester: string;
  year: number;
  credits?: number;
  targetGrade?: string;
  currentAverage: number;
  status: 'active' | 'completed' | 'dropped';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CourseAssessment {
  id: string;
  courseId: string;
  name: string;
  assessmentType: 'exam' | 'assignment' | 'quiz' | 'project' | 'practical' | 'participation' | 'other';
  weight: number; // 0-100
  dueDate?: Date;
  totalMarks?: number;
  description?: string;
  status: 'pending' | 'submitted' | 'graded';
  createdAt: Date;
  updatedAt: Date;
}

export interface AssessmentMark {
  id: string;
  assessmentId: string;
  courseId: string;
  userId: string;
  marksObtained?: number;
  marksPercentage?: number;
  feedback?: string;
  submittedAt?: Date;
  recordedAt: Date;
  updatedAt: Date;
}

export interface SemesterTarget {
  id: string;
  userId: string;
  semester: string;
  year: number;
  targetGPA?: number;
  targetAverage?: number;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface CourseOutline {
  id: string;
  courseId: string;
  sourceType: 'manual' | 'pdf_upload' | 'image_upload' | 'text_input';
  sourceFileName?: string;
  sourceUrl?: string;
  blobStorageUrl?: string;
  parsedJson?: Record<string, any>;
  parseStatus: 'pending' | 'parsed' | 'failed';
  parseError?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface GradeRiskFlag {
  id: string;
  courseId: string;
  userId: string;
  riskType: string; // below_target, impossible_target, weak_area, failing_trajectory, etc.
  severity: 'low' | 'medium' | 'high' | 'critical';
  currentValue?: number;
  targetValue?: number;
  requiredValue?: number;
  description: string;
  resolved: boolean;
  createdAt: Date;
  resolvedAt?: Date;
}

export interface AcademicAdvice {
  id: string;
  userId: string;
  courseId?: string;
  adviceType: string; // priority_recommendation, weak_area_focus, study_strategy, etc.
  priority?: number;
  title: string;
  content: string;
  actionItems?: string[]; // JSON array parsed
  dismissed: boolean;
  generatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface GradeNotification {
  id: string;
  userId: string;
  courseId?: string;
  assessmentId?: string;
  notificationType: string; // low_grade_alert, upcoming_assessment, target_risk, mark_released, etc.
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  isRead: boolean;
  actionUrl?: string;
  triggeredAt: Date;
  readAt?: Date;
  createdAt: Date;
}

export interface GradeSnapshot {
  id: string;
  userId: string;
  courseId: string;
  snapshotDate: Date;
  currentAverage?: number;
  weightedAverage?: number;
  projectedFinalGrade?: number;
  remainingWeight?: number;
  passLikelihood?: number;
  createdAt: Date;
}

// Grade calculation result
export interface GradeCalculationResult {
  currentAverage: number;
  weightedAverage: number;
  projectedFinalGrade: number;
  remainingWeight: number;
  remainingMarks: number;
  requiredScoreForTarget: number;
  passLikelihood: number;
  assessmentBreakdown: AssessmentBreakdown[];
  isOnTrack: boolean;
  riskFactors: string[];
}

export interface AssessmentBreakdown {
  assessmentId: string;
  name: string;
  type: string;
  weight: number;
  marksObtained?: number;
  marksPercentage?: number;
  status: string;
  contributionToGrade?: number;
}

// Course outline parsed data
export interface ParsedCourseOutline {
  courseName: string;
  courseCode?: string;
  lecturer?: string;
  semester: string;
  year: number;
  credits?: number;
  targetGrade?: string;
  assessments: ParsedAssessment[];
  notes?: string;
}

export interface ParsedAssessment {
  name: string;
  type: string;
  weight: number;
  dueDate?: string;
  totalMarks?: number;
  description?: string;
}

// API Request/Response types
export interface CreateCourseRequest {
  name: string;
  code?: string;
  lecturerName?: string;
  semester: string;
  year: number;
  credits?: number;
  targetGrade?: string;
  notes?: string;
}

export interface UpdateCourseRequest {
  name?: string;
  lecturerName?: string;
  targetGrade?: string;
  status?: 'active' | 'completed' | 'dropped';
  notes?: string;
}

export interface CreateAssessmentRequest {
  name: string;
  assessmentType: string;
  weight: number;
  dueDate?: Date;
  totalMarks?: number;
  description?: string;
}

export interface UpdateAssessmentRequest {
  name?: string;
  weight?: number;
  dueDate?: Date;
  totalMarks?: number;
  description?: string;
}

export interface RecordMarkRequest {
  marksObtained: number;
  marksPercentage?: number;
  feedback?: string;
  submittedAt?: Date;
}

export interface UploadCourseOutlineRequest {
  file: File | Buffer;
  fileName: string;
  courseId: string;
}

export interface SemesterTargetRequest {
  semester: string;
  year: number;
  targetGPA?: number;
  targetAverage?: number;
  description?: string;
}
