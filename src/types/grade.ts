// Wave 2: Grade Intelligence System - Frontend type definitions
// Shared models for course tracking, grade calculation, and forecasting

export interface Course {
  id: string;
  userId?: string;
  name: string;
  code?: string;
  lecturerName?: string;
  semester?: string;
  year?: number;
  credits?: number;
  targetGrade?: string;
  currentAverage?: number;
  status?: 'active' | 'completed' | 'dropped';
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CourseAssessment {
  id: string;
  courseId: string;
  name: string;
  assessmentType: 'exam' | 'assignment' | 'quiz' | 'project' | 'practical' | 'participation' | 'other' | string;
  weight: number;
  dueDate?: string;
  totalMarks?: number;
  description?: string;
  status: 'pending' | 'submitted' | 'graded' | string;
  createdAt?: string;
  updatedAt?: string;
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

export interface CreateAssessmentRequest {
  name: string;
  assessmentType: string;
  weight: number;
  dueDate?: Date;
  totalMarks?: number;
  description?: string;
}
