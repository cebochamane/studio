// APS API — frontend calls to the APS Intelligence backend
import { apiGet, apiPost } from '@/lib/api';

export interface APSSubjectResult {
  subject: string;
  percentage: number;
  apsLevel: number;
}

export interface APSData {
  subjects: APSSubjectResult[];
  totalAPS: number;
  subjectCount: number;
  maxAPS: number;
}

export interface APSProjection {
  currentAPS: number;
  projectedAPS: number;
  gap: number;
  isOnTrack: boolean;
}

export interface APSResponse {
  aps: APSData | null;
  subjects: Array<{ subject: string; percentage: number }>;
  projection: APSProjection | null;
  latestSnapshot: { targetAPS: number | null } | null;
  message?: string;
}

export interface APSRequirement {
  institutionName: string;
  programmeName: string;
  minAPS: number;
  minMaths: number | null;
  minEnglish: number | null;
  minScience: number | null;
}

export async function getCurrentAPS(): Promise<APSResponse> {
  const res = await apiGet<APSResponse>('aps');
  if (!res.success || !res.data) {
    return { aps: null, subjects: [], projection: null, latestSnapshot: null };
  }
  return res.data;
}

export async function getAPSRequirements(): Promise<APSRequirement[]> {
  const res = await apiGet<APSRequirement[]>('aps/requirements');
  if (!res.success || !res.data) return [];
  return res.data;
}

export async function setAPSTarget(targetAPS: number): Promise<boolean> {
  const res = await apiPost<{ targetAPS: number }>('aps/target', { targetAPS });
  return res.success;
}
