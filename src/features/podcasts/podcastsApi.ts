import { apiPost, apiGet } from '@/lib/api';

export interface Podcast {
  id: string;
  userId: string;
  lectureId?: string;
  title: string;
  script: string;
  audioUrl?: string;
  voiceName: string;
  estimatedDuration: number;
  createdAt: string;
}

export async function generatePodcast(params: {
  script: string;
  title: string;
  voiceName?: string;
  lectureId?: string;
}): Promise<Podcast> {
  const res = await apiPost<Podcast>('podcasts/generate', params);
  if (!res.success || !res.data) {
    throw new Error(res.error || 'Failed to generate podcast');
  }
  return res.data;
}

export async function listUserPodcasts(): Promise<Podcast[]> {
  const res = await apiGet<Podcast[]>('podcasts');
  return res.success && res.data ? res.data : [];
}

export function getPodcastDownloadUrl(audioUrl: string): string {
  return audioUrl;
}
