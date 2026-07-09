import { apiGet, apiPost, apiDelete } from '@/lib/api';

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
  courseCode?: string;
  university?: string;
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

export async function deleteCourse(courseId: string): Promise<void> {
  const res = await apiDelete(`grades/courses/${courseId}`, {});
  if (!res.success) throw new Error(res.error || 'Failed to delete course');
}

export async function addAssessment(courseId: string, params: {
  name: string;
  assessmentType: string;
  weight: number;
}): Promise<Assessment> {
  const res = await apiPost<Assessment>(`grades/courses/${courseId}/assessments`, params as unknown as Record<string, unknown>);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to add assessment');
  return res.data;
}

// ── Community shared outlines ─────────────────────────────────────────────────

export interface SharedOutline {
  id: string;
  university: string;
  courseCode: string;
  courseName: string;
  semester?: string;
  year?: number;
  assessmentsCount: number;
  usageCount: number;
  createdAt: string;
}

export async function searchSharedOutlines(params: {
  university?: string;
  courseCode?: string;
  q?: string;
}): Promise<SharedOutline[]> {
  const parts: string[] = [];
  if (params.university) parts.push(`university=${encodeURIComponent(params.university)}`);
  if (params.courseCode) parts.push(`courseCode=${encodeURIComponent(params.courseCode)}`);
  if (params.q) parts.push(`q=${encodeURIComponent(params.q)}`);
  const qs = parts.join('&');
  const res = await apiGet<SharedOutline[]>(`grades/shared-outlines${qs ? `?${qs}` : ''}`);
  return res.success && res.data ? res.data : [];
}

export async function contributeOutline(payload: {
  university: string;
  courseCode: string;
  courseName: string;
  semester?: string;
  year?: number;
  content: string;
  parsedJson?: unknown;
}): Promise<{ id: string }> {
  const res = await apiPost<{ id: string }>('grades/shared-outlines', payload as unknown as Record<string, unknown>);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to contribute');
  return res.data;
}

export async function useSharedOutline(sharedId: string): Promise<UploadOutlineResult> {
  const res = await apiPost<UploadOutlineResult>(`grades/shared-outlines/${sharedId}/use`, {});
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to add course');
  return res.data;
}

export async function getSharedOutlineSuggestions(params: {
  field: 'university' | 'courseCode';
  q: string;
  university?: string;
}): Promise<Array<{ university?: string; courseCode?: string; courseName?: string }>> {
  const parts = [`field=${params.field}`, `q=${encodeURIComponent(params.q)}`];
  if (params.university) parts.push(`university=${encodeURIComponent(params.university)}`);
  const res = await apiGet<Array<{ university?: string; courseCode?: string; courseName?: string }>>(
    `grades/shared-outlines/suggestions?${parts.join('&')}`
  );
  return res.success && res.data ? res.data : [];
}
