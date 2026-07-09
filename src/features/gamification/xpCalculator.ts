export type XpEventType =
  | 'note_created'
  | 'flashcard_reviewed'
  | 'mock_test_completed'
  | 'daily_login'
  // Academic performance events — XP reflects real grade signals
  | 'assessment_graded'
  | 'grade_improved'
  | 'target_achieved';

export type BadgeId = 'first_win' | 'consistent_learner' | 'test_starter' | 'grade_climber' | 'target_crusher';

export interface XpEvent {
  type: XpEventType;
  meta?: Record<string, unknown>;
}

export interface XpContext {
  hasAnyXp: boolean;
  loginStreak: number;
  hasCompletedMockTest: boolean;
  /** Previous current average before this grade update (0 if first) */
  previousAverage?: number;
  /** Target grade as numeric 0-100 */
  targetNumeric?: number;
}

export interface XpAward {
  xpDelta: number;
  reason: string;
  badgesUnlocked: BadgeId[];
}

export type LeagueTier = 'Bronze' | 'Silver' | 'Gold' | 'Platinum' | 'Elite';

export function getLeagueTier(xp: number): LeagueTier {
  if (xp >= 50_000)  return 'Elite';
  if (xp >= 14_000)  return 'Platinum';
  if (xp >= 5_000)   return 'Gold';
  if (xp >= 1_400)   return 'Silver';
  return 'Bronze';
}

/**
 * Map a numeric grade (0-100) to an XP multiplier.
 * Higher grades earn more XP to reinforce academic excellence.
 */
function gradePerformanceMultiplier(percentage: number): number {
  if (percentage >= 90) return 2.0;  // Distinction
  if (percentage >= 75) return 1.5;  // Merit
  if (percentage >= 60) return 1.2;  // Credit
  if (percentage >= 50) return 1.0;  // Pass
  return 0.8;                         // Below pass — still reward effort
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

    // ── Academic performance events ──
    case 'assessment_graded': {
      // Base 50 XP for completing an assessment, scaled by performance
      const percentage = (event.meta?.percentage as number) ?? 50;
      const base = 50;
      xpDelta = Math.round(base * gradePerformanceMultiplier(percentage));
      reason = `Assessment graded: ${percentage.toFixed(0)}%`;
      break;
    }
    case 'grade_improved': {
      // Reward improvement: bigger jump = more XP
      const prev = ctx.previousAverage ?? 0;
      const current = (event.meta?.currentAverage as number) ?? prev;
      const improvement = current - prev;
      if (improvement > 0) {
        xpDelta = Math.round(30 + improvement * 2); // +2 XP per percentage point gained
        reason = `Grade improved by ${improvement.toFixed(0)}%`;
      } else {
        xpDelta = 10; // Small consolation for checking
        reason = 'Grade checked';
      }
      break;
    }
    case 'target_achieved': {
      xpDelta = 200;
      reason = 'Target grade achieved!';
      break;
    }
    default:
      xpDelta = 0;
      reason = 'XP';
  }

  const badgesUnlocked: BadgeId[] = [];
  if (!ctx.hasAnyXp && xpDelta > 0) badgesUnlocked.push('first_win');
  if (event.type === 'mock_test_completed' && !ctx.hasCompletedMockTest) badgesUnlocked.push('test_starter');
  if (ctx.loginStreak >= 3) badgesUnlocked.push('consistent_learner');
  if (event.type === 'grade_improved' && (ctx.previousAverage ?? 0) > 0 && ((event.meta?.currentAverage as number) ?? 0) > (ctx.previousAverage ?? 0)) {
    badgesUnlocked.push('grade_climber');
  }
  if (event.type === 'target_achieved') badgesUnlocked.push('target_crusher');

  return { xpDelta, reason, badgesUnlocked };
}
