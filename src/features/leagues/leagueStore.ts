import {
  createStudyGroup,
  getLeagueProfile as getLeagueProfileFromApi,
  joinStudyGroup,
  listStudyGroups,
  saveLeagueProfile,
} from '@/features/persistence/persistenceApi';

export type LeagueType = 'global' | 'provincial' | 'group';

export interface StudyGroup {
  id: string;
  name: string;
  ownerUserId: string;
  province: string | null;
  inviteCode: string;
  members: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LeagueProfile {
  userId: string;
  province: string | null;
}

export async function getLeagueProfile(userId: string): Promise<LeagueProfile> {
  const profile = await getLeagueProfileFromApi();
  return profile ?? { userId, province: null };
}

export function setLeagueProfile(profile: LeagueProfile) {
  return saveLeagueProfile(profile.province);
}

export async function createGroup(params: { name: string; ownerUserId: string; province?: string | null }) {
  return createStudyGroup(params.name, params.province ?? null);
}

export async function joinGroupByCode(params: { userId: string; inviteCode: string }) {
  const group = await joinStudyGroup(params.inviteCode);
  return { ok: true as const, group };
}

export async function listGroups(): Promise<StudyGroup[]> {
  return listStudyGroups();
}

export async function listGroupsForUser(userId: string): Promise<StudyGroup[]> {
  return listStudyGroups();
}
