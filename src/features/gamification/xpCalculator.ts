export type XpEventType =
  | 'note_created'
  | 'flashcard_reviewed'
  | 'mock_test_completed'
  | 'daily_login';

export type BadgeId = 'first_win' | 'consistent_learner' | 'test_starter';

export interface XpEvent {
  type: XpEventType;
  meta?: Record<string, unknown>;
}

export interface XpContext {
  hasAnyXp: boolean;
  loginStreak: number;
  hasCompletedMockTest: boolean;
}

export interface XpAward {
  xpDelta: number;
  reason: string;
  badgesUnlocked: BadgeId[];
}

export type LeagueTier = 'Bronze League' | 'Silver League' | 'Gold League' | 'Elite League';

export function getLeagueTier(xp: number): LeagueTier {
  if (xp >= 3000) return 'Elite League';
  if (xp >= 1500) return 'Gold League';
  if (xp >= 500) return 'Silver League';
  return 'Bronze League';
}

export function calculateXp(event: XpEvent, ctx: XpContext): XpAward {
  let xpDelta = 0;
  let reason = '';

  switch (event.type) {
    case 'note_created':
      xpDelta = 15;
      reason = 'Created a note';
      break;
    case 'flashcard_reviewed': {
      const grade = (event.meta?.grade as string | undefined) ?? 'good';
      xpDelta = grade === 'again' ? 2 : 5;
      reason = grade === 'again' ? 'Reviewed a flashcard (again)' : 'Reviewed a flashcard';
      break;
    }
    case 'mock_test_completed':
      xpDelta = 120;
      reason = 'Completed a mock test';
      break;
    case 'daily_login':
      xpDelta = 20;
      reason = 'Daily login bonus';
      break;
    default:
      xpDelta = 0;
      reason = 'XP';
  }

  const badgesUnlocked: BadgeId[] = [];
  if (!ctx.hasAnyXp && xpDelta > 0) badgesUnlocked.push('first_win');
  if (event.type === 'mock_test_completed' && !ctx.hasCompletedMockTest) badgesUnlocked.push('test_starter');
  if (ctx.loginStreak >= 3) badgesUnlocked.push('consistent_learner');

  return { xpDelta, reason, badgesUnlocked };
}
