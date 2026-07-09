import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { apiGet, apiPost, apiPut } from '@/lib/api';
import { popEvents } from '@/lib/popEvents';

const XP_MESSAGES = [
  "You showed up. That's everything.",
  "Hard work stacks up. Keep going.",
  "Every session gets you closer.",
  "Consistency is your superpower.",
  "You're building something real.",
  "Small steps, big destinations.",
  "Your future self will thank you.",
];

const QUEST_MESSAGES = [
  "Another one down. You're on a roll!",
  "Habits like these change lives.",
  "Checked off. Keep the momentum.",
  "You're doing the work. It shows.",
  "One more step in the right direction.",
];

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const LEVELS = [
  { level: 1,  title: 'Seeker',      xpRequired: 0 },
  { level: 2,  title: 'Ignited',     xpRequired: 200 },
  { level: 3,  title: 'Rookie',      xpRequired: 600 },
  { level: 4,  title: 'Hustler',     xpRequired: 1_400 },
  { level: 5,  title: 'Contender',   xpRequired: 2_800 },
  { level: 6,  title: 'Grinder',     xpRequired: 5_000 },
  { level: 7,  title: 'Tactician',   xpRequired: 8_500 },
  { level: 8,  title: 'Scholar',     xpRequired: 14_000 },
  { level: 9,  title: 'Vanguard',    xpRequired: 22_000 },
  { level: 10, title: 'Ace',         xpRequired: 34_000 },
  { level: 11, title: 'Sage',        xpRequired: 50_000 },
  { level: 12, title: 'Prodigy',     xpRequired: 72_000 },
  { level: 13, title: 'Elite',       xpRequired: 103_000 },
  { level: 14, title: 'Luminary',    xpRequired: 145_000 },
  { level: 15, title: 'Champion',    xpRequired: 202_000 },
  { level: 16, title: 'Legend',      xpRequired: 280_000 },
  { level: 17, title: 'Titan',       xpRequired: 385_000 },
  { level: 18, title: 'Virtuoso',    xpRequired: 525_000 },
  { level: 19, title: 'Mastermind',  xpRequired: 710_000 },
  { level: 20, title: 'Transcendent',xpRequired: 950_000 },
];

interface Quest {
  id: string;
  title: string;
  xpReward: number;
  completed: boolean;
}

interface DayActivity {
  date: string;
  minutes: number;
  sessions: number;
}

interface GameState {
  xp: number;
  streak: number;
  longestStreak: number;
  lastStudyDate: string | null;
  lastDailyLoginDate: string | null;
  quests: Quest[];
  questsLastReset: string;
  activityLog: DayActivity[];
  totalSessions: number;
}

interface GameContextType {
  xp: number;
  level: typeof LEVELS[0];
  nextLevel: typeof LEVELS[0] | null;
  xpProgress: number;
  streak: number;
  quests: Quest[];
  activityLog: DayActivity[];
  totalSessions: number;
  addXP: (amount: number) => void;
  completeQuest: (questId: string) => void;
  logSession: (minutes: number) => void;
  resetState: () => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

const getToday = () => new Date().toISOString().split('T')[0];

const generateDailyQuests = (): Quest[] => [
  { id: 'q1', title: 'Study for 25 minutes', xpReward: 25, completed: false },
  { id: 'q2', title: "Review yesterday's notes", xpReward: 25, completed: false },
  { id: 'q3', title: "Plan tomorrow's study session", xpReward: 25, completed: false },
  { id: 'q4', title: 'Summarize one lecture', xpReward: 25, completed: false },
];

const defaultState: GameState = {
  xp: 0,
  streak: 0,
  longestStreak: 0,
  lastStudyDate: null,
  lastDailyLoginDate: null,
  quests: generateDailyQuests(),
  questsLastReset: getToday(),
  activityLog: [],
  totalSessions: 0,
};

type XpAwardResponse = {
  xp: number;
  streak: number;
  longestStreak: number;
  lastStudyDate: string | null;
  lastDailyLoginDate?: string;
  totalSessions?: number;
  xpAwarded: number;
  activityLog?: DayActivity[];
  quests?: Quest[];
  alreadyAwarded?: boolean;
};

export const GameProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [state, setState] = useState<GameState>(defaultState);
  const hydratedRef = useRef(false);
  const prevLevelRef = useRef<number>(1);
  const stateRef = useRef(state);
  useEffect(() => { stateRef.current = state; }, [state]);

  useEffect(() => {
    hydratedRef.current = false;
    if (!user) {
      setState(defaultState);
      hydratedRef.current = true;
      return;
    }

    const load = async () => {
      try {
        const res = await apiGet<{
          xp: number;
          streak: number;
          longestStreak: number;
          lastStudyDate: string | null;
          lastDailyLoginDate: string | null;
          quests: Array<{ id: string; title: string; xpReward: number; completed: boolean }>;
          questsLastReset?: string;
          activityLog: Array<{ date: string; minutes: number; sessions: number }>;
          totalSessions: number;
        }>('gamification/state');

        if (res.success && res.data) {
          const loaded = res.data;
          const today = getToday();
          const shouldAwardDailyLogin = loaded.lastDailyLoginDate !== today;
          const nextState: GameState = {
            xp: loaded.xp ?? 0,
            streak: loaded.streak ?? 0,
            longestStreak: loaded.longestStreak ?? 0,
            lastStudyDate: loaded.lastStudyDate ?? null,
            lastDailyLoginDate: loaded.lastDailyLoginDate ?? null,
            quests: loaded.quests?.length ? loaded.quests.map((quest, index) => ({
              id: quest.id || `q${index + 1}`,
              title: quest.title,
              xpReward: quest.xpReward,
              completed: quest.completed
            })) : generateDailyQuests(),
            questsLastReset: loaded.questsLastReset || today,
            activityLog: loaded.activityLog ?? [],
            totalSessions: loaded.totalSessions ?? 0,
          };
          setState(nextState);
          hydratedRef.current = true;
          prevLevelRef.current = [...LEVELS].reverse().find(l => nextState.xp >= l.xpRequired)?.level ?? 1;

          if (shouldAwardDailyLogin) {
            void apiPost<XpAwardResponse>('gamification/xp/award', { activity: 'daily_login' }).then(awardRes => {
              if (awardRes.success && awardRes.data && !awardRes.data.alreadyAwarded) {
                const d = awardRes.data;
                setState(prev => ({
                  ...prev,
                  xp: d.xp,
                  streak: d.streak,
                  longestStreak: d.longestStreak,
                  lastDailyLoginDate: today,
                }));
                setTimeout(() => {
                  popEvents.emit({
                    emoji: '🌅',
                    headline: 'Welcome back!',
                    message: `+${d.xpAwarded} XP for showing up today.${d.streak > 1 ? ` Day ${d.streak} streak!` : ''}`,
                    color: '#f59e0b',
                  });
                }, 1200);
              }
            }).catch(() => {});
          }
          return;
        }
      } catch {
        // Fall back to a clean in-memory state; the UI still works offline.
      }

      setState(defaultState);
      hydratedRef.current = true;
    };

    void load();
  }, [user]);

  useEffect(() => {
    if (!user || !hydratedRef.current) return;
    // Only safe display fields are sent — XP/streak are server-authoritative
    void apiPut('gamification/state', {
      quests: state.quests as unknown as Record<string, unknown>[],
      questsLastReset: state.questsLastReset,
      activityLog: state.activityLog as unknown as Record<string, unknown>[],
      hasCompletedMockTest: state.hasCompletedMockTest,
    }).catch(() => {
      // Ignore transient persistence failures; the next write will retry.
    });
  }, [state, user]);

  const currentLevel = [...LEVELS].reverse().find(l => state.xp >= l.xpRequired) || LEVELS[0];
  const nextLevel = LEVELS.find(l => l.xpRequired > state.xp) || null;
  const xpProgress = nextLevel
    ? ((state.xp - currentLevel.xpRequired) / (nextLevel.xpRequired - currentLevel.xpRequired)) * 100
    : 100;

  useEffect(() => {
    if (!hydratedRef.current) return;
    const newLevel = currentLevel.level;
    if (newLevel > prevLevelRef.current) {
      const LEVEL_UP_MESSAGES: Record<number, string> = {
        2:  "The spark is lit. Don't let it go out.",
        3:  "You're officially in the game. Time to prove it.",
        4:  "Hustle is a habit. You've got it.",
        5:  "People are starting to notice. Keep going.",
        6:  "This is where most people stop. You didn't.",
        7:  "You're not just working hard — you're working smart.",
        8:  "Deep knowledge is rare. You're building it.",
        9:  "You're ahead of the pack. Stay hungry.",
        10: "Top 10% mindset. This is what it looks like.",
        11: "Wisdom can't be faked. You've earned this.",
        12: "Prodigies aren't born — they show up every day. Like you.",
        13: "Elite isn't a title. It's a standard you hold.",
        14: "A luminary lights the way for others. Be that.",
        15: "Champions don't wait for the right moment. They make it.",
        16: "Legends leave a mark. You're carving yours.",
        17: "Titan. Unmovable. Unstoppable. Undeniable.",
        18: "Virtuosity is mastery that makes the impossible look easy.",
        19: "You see the whole board. That's the Mastermind.",
        20: "There are no words. You went all the way.",
      };
      const isHighMilestone = newLevel >= 10;
      popEvents.emit({
        emoji: newLevel >= 15 ? '👑' : newLevel >= 10 ? '⚡' : '🚀',
        headline: `Level ${newLevel} — ${currentLevel.title}!`,
        message: LEVEL_UP_MESSAGES[newLevel] ?? "Keep stacking. The top is worth it.",
        color: newLevel >= 15 ? '#a855f7' : newLevel >= 10 ? '#f59e0b' : '#22c55e',
        duration: isHighMilestone ? 7000 : 5000,
      });
    }
    prevLevelRef.current = newLevel;
  }, [currentLevel.level, currentLevel.title]);

  const addXP = useCallback((amount: number) => {
    setState(prev => ({ ...prev, xp: prev.xp + amount }));
  }, []);

  const completeQuest = useCallback((questId: string) => {
    const quest = stateRef.current.quests.find(q => q.id === questId);
    if (!quest || quest.completed) return;
    // Optimistic: mark quest complete immediately for responsive UI
    setState(prev => ({
      ...prev,
      quests: prev.quests.map(q => q.id === questId ? { ...q, completed: true } : q),
    }));
    void apiPost<XpAwardResponse>('gamification/xp/award', { activity: 'quest', questId })
      .then(res => {
        if (res.success && res.data && !res.data.alreadyAwarded) {
          setState(prev => ({ ...prev, xp: res.data!.xp }));
          popEvents.emit({
            emoji: '⚡',
            headline: `+${res.data!.xpAwarded} XP!`,
            message: pick(QUEST_MESSAGES),
            color: '#22c55e',
          });
        }
      })
      .catch(() => {});
  }, []);

  const logSession = useCallback((minutes: number) => {
    const today = getToday();
    const prevStreak = stateRef.current.streak;
    // Optimistic activityLog update for the chart
    setState(prev => {
      const existingIdx = prev.activityLog.findIndex(a => a.date === today);
      const newLog = [...prev.activityLog];
      if (existingIdx >= 0) {
        newLog[existingIdx] = { ...newLog[existingIdx], minutes: newLog[existingIdx].minutes + minutes, sessions: newLog[existingIdx].sessions + 1 };
      } else {
        newLog.push({ date: today, minutes, sessions: 1 });
      }
      return { ...prev, activityLog: newLog };
    });
    void apiPost<XpAwardResponse>('gamification/xp/award', { activity: 'study_session' })
      .then(res => {
        if (res.success && res.data) {
          const d = res.data;
          const isNewStreak = d.streak > prevStreak;
          setState(prev => ({
            ...prev,
            xp: d.xp,
            streak: d.streak,
            longestStreak: d.longestStreak,
            lastStudyDate: d.lastStudyDate,
            totalSessions: d.totalSessions ?? prev.totalSessions,
            activityLog: d.activityLog ?? prev.activityLog,
          }));
          popEvents.emit({
            emoji: isNewStreak ? '🔥' : '✨',
            headline: `+${d.xpAwarded} XP!`,
            message: isNewStreak
              ? `${d.streak}-day streak! ${pick(XP_MESSAGES)}`
              : pick(XP_MESSAGES),
            color: '#22c55e',
          });
        }
      })
      .catch(() => {});
  }, []);

  const resetState = useCallback(() => {
    setState(defaultState);
  }, []);

  return (
    <GameContext.Provider value={{
      xp: state.xp,
      level: currentLevel,
      nextLevel,
      xpProgress,
      streak: state.streak,
      quests: state.quests,
      activityLog: state.activityLog,
      totalSessions: state.totalSessions,
      addXP,
      completeQuest,
      logSession,
      resetState,
    }}>
      {children}
    </GameContext.Provider>
  );
};

export const useGame = () => {
  const ctx = useContext(GameContext);
  if (!ctx) throw new Error('useGame must be used within GameProvider');
  return ctx;
};
