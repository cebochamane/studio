import { apiDelete, apiGet, apiPost, apiPut } from '@/lib/api';

export interface Quest {
  id: string;
  title: string;
  xpReward: number;
  completed: boolean;
}

export interface ActivityLogItem {
  date: string;
  minutes: number;
  sessions: number;
}

export interface GamificationState {
  userId: string;
  xp: number;
  streak: number;
  longestStreak: number;
  lastStudyDate: string | null;
  lastDailyLoginDate: string | null;
  totalSessions: number;
  hasCompletedMockTest: boolean;
  quests: Quest[];
  activityLog: ActivityLogItem[];
  badges: string[];
}

export interface DashboardLayoutState {
  layout: string[];
}

export interface StudyPlan {
  id: string;
  userId: string;
  subject: string;
  goal: string;
  duration: number;
  dueDate: string;
  completed: boolean;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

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

export interface LeagueSnapshotRow {
  userId: string;
  username: string;
  xp: number;
  streak: number;
  rank: number;
  tier?: string;
}

export interface LeagueMovement {
  direction: 'up' | 'down' | 'stable';
  positionsChanged: number;
  reason: string;
}

export interface LeagueSnapshot {
  profile: { userId: string; province: string | null };
  currentUser: { id: string; name: string; email: string; xp: number; streak: number };
  globalRows: LeagueSnapshotRow[];
  provincialRows: LeagueSnapshotRow[];
  gradeRows?: LeagueSnapshotRow[];
  groupLeaderboards: Array<{ id: string; name: string; inviteCode: string; rows: LeagueSnapshotRow[] }>;
  provinces: string[];
  movement?: LeagueMovement;
}

export interface MockTestSource {
  id: string;
  userId: string;
  folder: string;
  title: string;
  notes: string;
  difficulty: 'easy' | 'medium' | 'hard';
  mode: 'mixed' | 'mcq' | 'short';
  generatedJson?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MockTestCompletion {
  mockTestId: string;
  userId: string;
  scoreJson?: string | null;
  marked: boolean;
  completedAt: string;
}

export async function getGamificationState(): Promise<GamificationState | null> {
  const res = await apiGet<GamificationState>('gamification/state');
  return res.success && res.data ? res.data : null;
}

export async function saveGamificationState(state: Partial<GamificationState>) {
  return apiPut<GamificationState>('gamification/state', state);
}

export async function getDashboardLayout(): Promise<string[]> {
  const res = await apiGet<DashboardLayoutState>('dashboard/layout');
  return res.success && res.data ? res.data.layout : [];
}

export async function saveDashboardLayout(layout: string[]): Promise<string[]> {
  const res = await apiPut<DashboardLayoutState>('dashboard/layout', { layout });
  return res.success && res.data ? res.data.layout : layout;
}

export async function listStudyPlans(): Promise<StudyPlan[]> {
  const res = await apiGet<StudyPlan[]>('study-plans');
  return res.success && res.data ? res.data : [];
}

export async function saveStudyPlan(plan: Partial<StudyPlan> & { subject: string; goal: string; duration?: number; dueDate: string; id?: string }): Promise<StudyPlan> {
  const res = await apiPost<StudyPlan>('study-plans', plan);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to save study plan');
  return res.data;
}

export async function deleteStudyPlan(id: string): Promise<void> {
  await apiDelete('study-plans', { id });
}

export async function getLeagueSnapshot(): Promise<LeagueSnapshot | null> {
  const res = await apiGet<LeagueSnapshot>('leagues');
  return res.success && res.data ? res.data : null;
}

export async function getLeagueProfile(): Promise<{ userId: string; province: string | null } | null> {
  const snapshot = await getLeagueSnapshot();
  return snapshot?.profile ?? null;
}

export async function saveLeagueProfile(province: string | null): Promise<LeagueSnapshot | null> {
  const res = await apiPut<LeagueSnapshot>('leagues', { province });
  return res.success && res.data ? res.data : null;
}

export async function createStudyGroup(name: string, province?: string | null): Promise<StudyGroup> {
  const res = await apiPost<StudyGroup>('study-groups', { name, province });
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to create study group');
  return res.data;
}

export async function joinStudyGroup(inviteCode: string): Promise<StudyGroup> {
  const res = await apiPost<StudyGroup>('study-groups/join', { inviteCode });
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to join study group');
  return res.data;
}

export async function listStudyGroups(): Promise<StudyGroup[]> {
  const res = await apiGet<StudyGroup[]>('study-groups');
  return res.success && res.data ? res.data : [];
}

export async function listMockTests(): Promise<{ sources: MockTestSource[]; completions: MockTestCompletion[] }> {
  const res = await apiGet<{ sources: MockTestSource[]; completions: MockTestCompletion[] }>('mock-tests');
  return res.success && res.data ? res.data : { sources: [], completions: [] };
}

export async function saveMockTestSource(input: Partial<MockTestSource> & { folder: string; title: string; notes: string; difficulty: 'easy' | 'medium' | 'hard'; mode: 'mixed' | 'mcq' | 'short' }) {
  const res = await apiPost<MockTestSource>('mock-tests', input);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to save mock test');
  return res.data;
}

export async function deleteMockTestSource(id: string): Promise<void> {
  await apiDelete('mock-tests', { id });
}

export async function completeMockTest(input: { mockTestId: string; scoreJson?: string | null; marked: boolean }) {
  const res = await apiPost<MockTestCompletion>('mock-tests', input);
  if (!res.success || !res.data) throw new Error(res.error || 'Failed to mark mock test complete');
  return res.data;
}
