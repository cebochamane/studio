// Daily Return Feed — the addiction loop widget
// Computes what changed since last visit and presents it as progress/danger/action.
// Rule: "No neutral exits" — every session ends with progress, danger, or a next action.

import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  TrendingUp, TrendingDown, Zap, BookOpen,
  Trophy, Target, ArrowRight, Flame, Clock
} from 'lucide-react';
import { useGame } from '@/contexts/GameContext';
import { useAuth } from '@/contexts/AuthContext';
import { getLeagueSnapshot } from '@/features/persistence/persistenceApi';
import { getContentFeedItems } from './ContentFeedItems';

// ── Types ────────────────────────────────────────────────────────────

interface DailyReturnItem {
  type: 'progress' | 'danger' | 'action';
  icon: typeof TrendingUp;
  iconColor: string;
  bgColor: string;
  narrative: string;
  route?: string;
  routeLabel?: string;
}

interface LastVisitState {
  lastVisitDate: string;
  lastXp: number;
  lastStreak: number;
  lastRank: number | null;
}

const STORAGE_KEY = 'uhambo_last_visit_state';

// ── Helpers ──────────────────────────────────────────────────────────

function loadLastVisit(): LastVisitState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as LastVisitState;
  } catch {
    return null;
  }
}

function saveLastVisit(state: LastVisitState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage unavailable — non-critical
  }
}

function getToday(): string {
  return new Date().toISOString().split('T')[0];
}

function daysBetween(a: string, b: string): number {
  const msPerDay = 86400000;
  const d1 = new Date(a + 'T00:00:00').getTime();
  const d2 = new Date(b + 'T00:00:00').getTime();
  return Math.round((d2 - d1) / msPerDay);
}

// ── Component ────────────────────────────────────────────────────────

export default function DailyReturnFeed() {
  const navigate = useNavigate();
  const { xp, streak } = useGame();
  const { user } = useAuth();
  const [items, setItems] = useState<DailyReturnItem[]>([]);
  const [loading, setLoading] = useState(true);
  const isHS = user?.educationLevel === 'high_school';

  useEffect(() => {
    const build = async () => {
      const feedItems: DailyReturnItem[] = [];
      const last = loadLastVisit();
      const today = getToday();

      // ── 1. XP Change ────────────────────────────────────────────
      if (last) {
        const xpDelta = xp - last.lastXp;
        if (xpDelta > 0) {
          feedItems.push({
            type: 'progress',
            icon: TrendingUp,
            iconColor: 'text-green-600',
            bgColor: 'bg-green-50 dark:bg-green-950/20',
            narrative: `You earned ${xpDelta} XP since your last visit.`,
          });
        } else if (xpDelta === 0 && last.lastVisitDate !== today) {
          feedItems.push({
            type: 'action',
            icon: Zap,
            iconColor: 'text-blue-600',
            bgColor: 'bg-blue-50 dark:bg-blue-950/20',
            narrative: 'No XP gained yet. Complete a quiz or study session to start climbing.',
            route: '/study',
            routeLabel: 'Start studying',
          });
        }
      }

      // ── 2. Streak Status ────────────────────────────────────────
      if (streak > 0) {
        if (last && streak > last.lastStreak) {
          feedItems.push({
            type: 'progress',
            icon: Flame,
            iconColor: 'text-orange-600',
            bgColor: 'bg-orange-50 dark:bg-orange-950/20',
            narrative: `Study streak is now ${streak} days! Keep it going.`,
          });
        } else if (streak >= 3) {
          feedItems.push({
            type: 'progress',
            icon: Flame,
            iconColor: 'text-orange-500',
            bgColor: 'bg-orange-50 dark:bg-orange-950/20',
            narrative: `${streak}-day streak active. Don't break the chain.`,
          });
        }
      }

      // ── 3. League Rank Change ───────────────────────────────────
      try {
        const snapshot = await getLeagueSnapshot();
        if (snapshot?.globalRows?.length) {
          const myRow = snapshot.globalRows.find(r => r.xp === snapshot.currentUser.xp);
          const currentRank = myRow?.rank ?? null;

          if (last?.lastRank !== null && last?.lastRank !== undefined && currentRank !== null) {
            const rankDelta = last.lastRank - currentRank;
            if (rankDelta > 0) {
              feedItems.push({
                type: 'progress',
                icon: Trophy,
                iconColor: 'text-amber-600',
                bgColor: 'bg-amber-50 dark:bg-amber-950/20',
                narrative: `You moved up ${rankDelta} place${rankDelta > 1 ? 's' : ''} in the leaderboard!`,
                route: '/leagues',
                routeLabel: 'View rankings',
              });
            } else if (rankDelta < 0) {
              feedItems.push({
                type: 'danger',
                icon: TrendingDown,
                iconColor: 'text-red-600',
                bgColor: 'bg-red-50 dark:bg-red-950/20',
                narrative: `You dropped ${Math.abs(rankDelta)} place${Math.abs(rankDelta) > 1 ? 's' : ''} in the leaderboard. Study to recover.`,
                route: '/study',
                routeLabel: 'Study now',
              });
            }
          }

          // Save current rank for next comparison
          const newState: LastVisitState = {
            lastVisitDate: today,
            lastXp: xp,
            lastStreak: streak,
            lastRank: currentRank,
          };
          saveLastVisit(newState);
        }
      } catch {
        // League data unavailable — non-critical
        saveLastVisit({
          lastVisitDate: today,
          lastXp: xp,
          lastStreak: streak,
          lastRank: loadLastVisit()?.lastRank ?? null,
        });
      }

      // ── 4. Days since last visit ────────────────────────────────
      if (last && last.lastVisitDate !== today) {
        const days = daysBetween(last.lastVisitDate, today);
        if (days > 1) {
          feedItems.push({
            type: 'action',
            icon: Clock,
            iconColor: 'text-purple-600',
            bgColor: 'bg-purple-50 dark:bg-purple-950/20',
            narrative: `It's been ${days} days. Your grades may have shifted — check your projections.`,
            route: '/grades',
            routeLabel: 'Check grades',
          });
        }
      }

      // ── 5. New AI-generated content ──────────────────────────
      if (last?.lastVisitDate) {
        try {
          const contentItems = await getContentFeedItems(last.lastVisitDate, user?.educationLevel);
          for (const ci of contentItems) {
            feedItems.push({
              type: ci.type,
              icon: BookOpen,
              iconColor: ci.iconColor,
              bgColor: ci.bgColor,
              narrative: ci.narrative,
              route: ci.route,
              routeLabel: ci.routeLabel,
            });
          }
        } catch {
          // Content feed unavailable — non-critical
        }
      }

      // ── 6. "No neutral exits" fallback ──────────────────────────
      if (feedItems.length === 0) {
        feedItems.push({
          type: 'action',
          icon: Target,
          iconColor: 'text-blue-600',
          bgColor: 'bg-blue-50 dark:bg-blue-950/20',
          narrative: isHS
            ? 'Your grades are stable. Keep studying to maintain your APS and climb the leaderboard.'
            : 'Your grades are stable. Keep studying to maintain your position.',
          route: '/study',
          routeLabel: 'Study now',
        });
        feedItems.push({
          type: 'progress',
          icon: BookOpen,
          iconColor: 'text-green-600',
          bgColor: 'bg-green-50 dark:bg-green-950/20',
          narrative: 'Complete a quiz to earn XP and climb the leaderboard.',
          route: '/quiz',
          routeLabel: 'Take a quiz',
        });
      }

      setItems(feedItems);
      setLoading(false);
    };

    void build();
  }, [xp, streak, user?.educationLevel, isHS]);

  if (loading) {
    return (
      <Card className="p-5">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-muted rounded w-1/4" />
          <div className="h-12 bg-muted rounded w-full" />
          <div className="h-12 bg-muted rounded w-full" />
        </div>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-center justify-center w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/40">
          <Zap className="w-4 h-4 text-blue-600" />
        </div>
        <div>
          <h3 className="font-semibold text-foreground">What's changed</h3>
          <p className="text-xs text-muted-foreground">Your academic pulse</p>
        </div>
      </div>

      {/* Feed Items */}
      <div className="space-y-2">
        {items.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={idx}
              className={`flex items-center gap-3 p-3 rounded-lg ${item.bgColor}`}
            >
              <Icon className={`w-5 h-5 flex-shrink-0 ${item.iconColor}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-foreground">{item.narrative}</p>
              </div>
              {item.route && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="flex-shrink-0 gap-1 text-xs h-7"
                  onClick={() => navigate(item.route!)}
                >
                  {item.routeLabel || 'Go'}
                  <ArrowRight className="w-3 h-3" />
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
