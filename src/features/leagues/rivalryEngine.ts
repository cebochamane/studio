// Rivalry Engine — computes rivalry state from leaderboard data
// Pure computation, no API calls. Operates on existing LeagueSnapshotRow[].

import { LeagueSnapshotRow } from '@/features/persistence/persistenceApi';

export interface Rival {
  userId: string;
  username: string;
  xpGap: number;
}

export interface RivalryState {
  rivalAbove: Rival | null;
  rivalBelow: Rival | null;
  positionLabel: string;
  movementReason: string;
  yourRank: number;
  totalInLeaderboard: number;
}

/**
 * Compute rivalry state from a sorted leaderboard.
 * Rows must be sorted by rank ascending (rank 1 first).
 */
export function computeRivalry(
  rows: LeagueSnapshotRow[],
  currentUserId: string,
  context: 'global' | 'provincial' | 'group' = 'global',
  movement?: { direction: 'up' | 'down' | 'stable'; positionsChanged: number; reason: string } | null
): RivalryState {
  if (rows.length === 0) {
    return {
      rivalAbove: null,
      rivalBelow: null,
      positionLabel: 'No rankings yet',
      movementReason: '',
      yourRank: 0,
      totalInLeaderboard: 0,
    };
  }

  // Find current user position
  const yourIndex = rows.findIndex(r => r.userId === currentUserId);

  if (yourIndex < 0) {
    // User not in this leaderboard
    return {
      rivalAbove: null,
      rivalBelow: null,
      positionLabel: 'Not ranked yet',
      movementReason: '',
      yourRank: 0,
      totalInLeaderboard: rows.length,
    };
  }

  const yourRow = rows[yourIndex];
  const contextLabel = context === 'group' ? 'your group' : context === 'provincial' ? 'your province' : 'the leaderboard';

  // Rival above: the person directly ranked above you
  const rivalAbove = yourIndex > 0
    ? {
        userId: rows[yourIndex - 1].userId,
        username: rows[yourIndex - 1].username,
        xpGap: rows[yourIndex - 1].xp - yourRow.xp,
      }
    : null;

  // Rival below: the person directly ranked below you
  const rivalBelow = yourIndex < rows.length - 1
    ? {
        userId: rows[yourIndex + 1].userId,
        username: rows[yourIndex + 1].username,
        xpGap: yourRow.xp - rows[yourIndex + 1].xp,
      }
    : null;

  // Position label
  const positionLabel = yourRow.rank === 1
    ? `You are #1 in ${contextLabel}`
    : `You are #${yourRow.rank} in ${contextLabel}`;

  // Movement reason
  let movementReason = '';
  if (movement) {
    if (movement.direction === 'up') {
      movementReason = `You moved up ${movement.positionsChanged} place${movement.positionsChanged > 1 ? 's' : ''} — ${movement.reason}`;
    } else if (movement.direction === 'down') {
      movementReason = `You dropped ${movement.positionsChanged} place${movement.positionsChanged > 1 ? 's' : ''} — ${movement.reason}`;
    } else {
      movementReason = `Position stable. ${movement.reason}`;
    }
  } else {
    // Default movement reason from XP activity
    movementReason = generateDefaultMovementReason(yourRow);
  }

  return {
    rivalAbove,
    rivalBelow,
    positionLabel,
    movementReason,
    yourRank: yourRow.rank,
    totalInLeaderboard: rows.length,
  };
}

function generateDefaultMovementReason(row: LeagueSnapshotRow): string {
  if (row.streak >= 7) {
    return `${row.streak}-day streak keeping you strong.`;
  }
  if (row.streak >= 3) {
    return `${row.streak}-day study streak building momentum.`;
  }
  if (row.xp > 0) {
    return 'Keep studying to climb the rankings.';
  }
  return 'Start studying to enter the rankings.';
}

/**
 * Format an XP gap as a short narrative string.
 */
export function formatXpGap(gap: number, direction: 'behind' | 'ahead'): string {
  if (gap <= 0) return '';
  if (direction === 'behind') {
    return `${gap} XP behind`;
  }
  return `${gap} XP ahead`;
}
