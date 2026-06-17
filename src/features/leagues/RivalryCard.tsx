// Rivalry Card — shows closest competitors above and below
// Creates target fixation and emotional engagement with league rankings

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ArrowUp, ArrowDown, Minus, Swords, Trophy, Shield } from 'lucide-react';
import { getLeagueSnapshot } from '@/features/persistence/persistenceApi';
import { computeRivalry, formatXpGap, type RivalryState } from './rivalryEngine';

interface RivalryCardProps {
  currentUserId: string;
}

export default function RivalryCard({ currentUserId }: RivalryCardProps) {
  const [rivalry, setRivalry] = useState<RivalryState | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const snapshot = await getLeagueSnapshot();
        if (snapshot?.globalRows?.length) {
          const state = computeRivalry(
            snapshot.globalRows,
            currentUserId,
            'global',
            snapshot.movement ?? null
          );
          setRivalry(state);
        }
      } catch {
        // Silently fail — rivalry is non-critical
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [currentUserId]);

  if (loading) {
    return (
      <Card className="p-5">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-muted rounded w-1/3" />
          <div className="h-8 bg-muted rounded w-2/3" />
        </div>
      </Card>
    );
  }

  if (!rivalry || rivalry.yourRank === 0) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-3 mb-3">
          <Swords className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold text-foreground">League Rivals</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          Complete quizzes and study sessions to enter the leaderboard.
        </p>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Swords className="w-5 h-5 text-amber-500" />
          <h3 className="font-semibold text-foreground">League Rivals</h3>
        </div>
        <Badge variant="secondary">
          <Trophy className="w-3 h-3 mr-1" />
          #{rivalry.yourRank} / {rivalry.totalInLeaderboard}
        </Badge>
      </div>

      {/* Position Label */}
      <p className="text-sm font-medium text-foreground mb-3">
        {rivalry.positionLabel}
      </p>

      {/* Rival Above */}
      {rivalry.rivalAbove && (
        <div className="flex items-center justify-between p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-100 dark:border-red-900/30 mb-2">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-red-100 dark:bg-red-900/40">
              <ArrowUp className="w-4 h-4 text-red-600 dark:text-red-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{rivalry.rivalAbove.username}</p>
              <p className="text-xs text-muted-foreground">
                {formatXpGap(rivalry.rivalAbove.xpGap, 'behind')}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Ranked above you</p>
            <p className="text-xs font-medium text-red-600 dark:text-red-400">
              {rivalry.rivalAbove.xpGap} XP to catch up
            </p>
          </div>
        </div>
      )}

      {/* You */}
      <div className="flex items-center justify-between p-3 rounded-lg bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40 mb-2">
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40">
            <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-foreground">You</p>
            <p className="text-xs text-muted-foreground">Rank #{rivalry.yourRank}</p>
          </div>
        </div>
        <Badge variant="outline" className="text-blue-600 border-blue-300">
          Your position
        </Badge>
      </div>

      {/* Rival Below */}
      {rivalry.rivalBelow && (
        <div className="flex items-center justify-between p-3 rounded-lg bg-green-50 dark:bg-green-950/20 border border-green-100 dark:border-green-900/30 mb-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-full bg-green-100 dark:bg-green-900/40">
              <ArrowDown className="w-4 h-4 text-green-600 dark:text-green-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{rivalry.rivalBelow.username}</p>
              <p className="text-xs text-muted-foreground">
                {formatXpGap(rivalry.rivalBelow.xpGap, 'ahead')}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Chasing you</p>
            <p className="text-xs font-medium text-green-600 dark:text-green-400">
              {rivalry.rivalBelow.xpGap} XP gap
            </p>
          </div>
        </div>
      )}

      {/* Movement Reason */}
      {rivalry.movementReason && (
        <div className="flex items-center gap-2 pt-2 border-t border-border">
          {rivalry.movementReason.includes('moved up') ? (
            <ArrowUp className="w-3.5 h-3.5 text-green-600" />
          ) : rivalry.movementReason.includes('dropped') ? (
            <ArrowDown className="w-3.5 h-3.5 text-red-600" />
          ) : (
            <Minus className="w-3.5 h-3.5 text-muted-foreground" />
          )}
          <p className="text-xs text-muted-foreground">{rivalry.movementReason}</p>
        </div>
      )}
    </Card>
  );
}
