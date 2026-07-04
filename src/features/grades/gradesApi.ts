import { apiGet, apiPost } from '@/lib/api';

export interface Course {
  id: string;
  name: string;
  code?: string;
  lecturerName?: string;
  semester?: string;
  year?: number;
  credits?: number;
  targetGrade?: string;
  currentAverage?: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface Assessment {
  id: string;
  courseId: string;
  name: string;
  assessmentType: string;
  weight: number;
  dueDate?: string;
  status: string;
}

export interface AssessmentWithMark extends Assessment {
  marksPercentage?: number;
  marksObtained?: number;
  contributionToGrade?: number;
}

export interface CourseGrades {
  currentAverage?: number;
  weightedAverage?: number;
  projectedFinalGrade?: number;
  remainingWeight?: number;
  requiredScoreForTarget?: number;
  passLikelihood?: number;
  assessmentBreakdown?: AssessmentWithMark[];
}

export interface CourseDetail {
  course: Course;
  assessments: Assessment[];
  grades: CourseGrades;
}

export interface UploadOutlinePayload {
  content: string;
  moduleName: string;
  semester?: string;
  lecturerName?: string;
  credits?: number;
  targetGrade?: number;
}

export interface UploadOutlineResult {
  courseId: string;
  courseName: string;
  assessmentsCreated: number;
}

export async function listCourses(): Promise<Course[]> {
  const res = await apiGet<Course[]>('grades/courses');
  if (!res.success) throw new Error(res.error || 'Failed to load courses');
  return res.data ?? [];
}

export async function uploadCourseOutline(payload: UploadOutlinePayload): Promise<UploadOutlineResult> {
  const res = await apiPost<UploadOutlineResult>('grades/courses/upload-outline', payload as unknown as Record<string, unknown>);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to import course outline');
  return res.data;
}

export async function getCourse(courseId: string): Promise<CourseDetail> {
  const res = await apiGet<CourseDetail>(`grades/courses/${courseId}`);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to load course');
  return res.data;
}

export async function recordMark(courseId: string, assessmentId: string, score: number, maxScore = 100): Promise<void> {
  const res = await apiPost(`grades/courses/${courseId}/assessments/${assessmentId}/mark`, { score, maxScore });
  if (!res.success) throw new Error(res.error || 'Failed to save mark');
}
