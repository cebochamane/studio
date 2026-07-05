import { apiPost, apiGet } from '@/lib/api';

export type PodcastStatus = 'queued' | 'processing' | 'complete' | 'failed';
export type PodcastStage = 'ingest' | 'draft' | 'factcheck' | 'synthesize' | null;

export interface PodcastJob {
  jobId: string;
  title: string;
  status: PodcastStatus;
  stage: PodcastStage;
  audioUrl?: string;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Podcast {
  id: string;
  userId: string;
  title: string;
  audioUrl?: string;
  status?: PodcastStatus;
  createdAt: string;
}

export async function submitPodcastJob(sourceIds: string[], title?: string): Promise<{ jobId: string }> {
  const res = await apiPost<{ jobId: string }>('podcasts/from-docs', { sourceIds, title });
  if (!res.success || !res.data) {
    throw new Error(res.error || 'Failed to submit podcast job');
  }
  return res.data;
}

export async function getPodcastJobStatus(jobId: string): Promise<PodcastJob> {
  const res = await apiGet<PodcastJob>(`podcasts/status/${jobId}`);
  if (!res.success || !res.data) {
    throw new Error(res.error || 'Failed to get job status');
  }
  return res.data;
}

export async function listUserPodcasts(): Promise<Podcast[]> {
  const res = await apiGet<Podcast[]>('podcasts');
  return res.success && res.data ? res.data : [];
}

export async function generatePodcast(params: {
  script: string;
  title: string;
  lectureId: string;
}): Promise<Podcast> {
  const res = await apiPost<Podcast>('podcasts/generate', params);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to generate podcast');
  return res.data;
}
