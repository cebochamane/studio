import { BadgeId, calculateXp, XpEvent, getLeagueTier } from './xpCalculator';

export interface GamificationProfile {
  userId: string;
  badges: BadgeId[];
  lastDailyLoginDate: string | null; // YYYY-MM-DD
  loginStreak: number;
  hasCompletedMockTest: boolean;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  xp: number;
  streak: number;
  tier: ReturnType<typeof getLeagueTier>;
}

export function getOrCreateProfile(userId: string): GamificationProfile {
  return {
    userId,
    badges: [],
    lastDailyLoginDate: null,
    loginStreak: 0,
    hasCompletedMockTest: false,
  };
}

export function recordDailyLogin(userId: string): { awarded: boolean; xpDelta: number; badgesUnlocked: BadgeId[] } {
  const profile = getOrCreateProfile(userId);
  const ctx = {
    hasAnyXp: true,
    loginStreak: Math.max(profile.loginStreak, 1),
    hasCompletedMockTest: profile.hasCompletedMockTest,
  };
  const award = calculateXp({ type: 'daily_login' }, ctx);

  return { awarded: true, xpDelta: award.xpDelta, badgesUnlocked: award.badgesUnlocked };
}

export function awardXpEvent(params: {
  userId: string;
  event: XpEvent;
  hasAnyXp: boolean;
}): { xpDelta: number; badgesUnlocked: BadgeId[]; profile: GamificationProfile } {
  const profile = getOrCreateProfile(params.userId);
  const ctx = {
    hasAnyXp: params.hasAnyXp,
    loginStreak: profile.loginStreak,
    hasCompletedMockTest: profile.hasCompletedMockTest,
  };
  const award = calculateXp(params.event, ctx);
  const next: GamificationProfile = {
    ...profile,
    badges: mergeBadges(profile.badges, award.badgesUnlocked),
    hasCompletedMockTest: profile.hasCompletedMockTest || params.event.type === 'mock_test_completed',
  };
  return { xpDelta: award.xpDelta, badgesUnlocked: award.badgesUnlocked, profile: next };
}

function mergeBadges(existing: BadgeId[], toAdd: BadgeId[]): BadgeId[] {
  const set = new Set<BadgeId>(existing);
  for (const b of toAdd) set.add(b);
  return Array.from(set);
}

type StoredUser = { id: string; name: string; email: string };

export function listStoredUsers(): StoredUser[] {
  return [];
}

export function loadGameStateForUser(userId: string): { xp: number; streak: number } {
  return { xp: 0, streak: 0 };
}

export function buildLeaderboard(entries: Array<Omit<LeaderboardEntry, 'rank' | 'tier'>>): LeaderboardEntry[] {
  const sorted = [...entries].sort((a, b) => {
    if (b.xp !== a.xp) return b.xp - a.xp;
    return b.streak - a.streak;
  });
  return sorted.map((e, idx) => ({
    ...e,
    rank: idx + 1,
    tier: getLeagueTier(e.xp),
  }));
}
