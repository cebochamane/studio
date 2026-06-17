import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { apiGet, apiPut } from '@/lib/api';

const LEVELS = [
  { level: 1, title: 'Explorer', xpRequired: 0 },
  { level: 2, title: 'Learner', xpRequired: 500 },
  { level: 3, title: 'Scholar', xpRequired: 1500 },
  { level: 4, title: 'Achiever', xpRequired: 3000 },
  { level: 5, title: 'Master', xpRequired: 5000 },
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

export const GameProvider = ({ children }: { children: ReactNode }) => {
  const { user } = useAuth();
  const [state, setState] = useState<GameState>(defaultState);
  const hydratedRef = useRef(false);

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
          const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
          const shouldAwardDailyLogin = loaded.lastDailyLoginDate !== today;
          const nextStreak = shouldAwardDailyLogin
            ? (loaded.lastDailyLoginDate === yesterday ? (loaded.streak ?? 0) + 1 : 1)
            : (loaded.streak ?? 0);
          const nextLongestStreak = Math.max(loaded.longestStreak ?? 0, nextStreak);
          const nextState: GameState = {
            xp: (loaded.xp ?? 0) + (shouldAwardDailyLogin ? 20 : 0),
            streak: nextStreak,
            longestStreak: nextLongestStreak,
            lastStudyDate: loaded.lastStudyDate ?? null,
            lastDailyLoginDate: shouldAwardDailyLogin ? today : loaded.lastDailyLoginDate ?? null,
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
          if (shouldAwardDailyLogin) {
            void apiPut('gamification/state', {
              xp: nextState.xp,
              streak: nextState.streak,
              longestStreak: nextState.longestStreak,
              lastStudyDate: nextState.lastStudyDate,
              lastDailyLoginDate: nextState.lastDailyLoginDate,
              quests: nextState.quests,
              questsLastReset: nextState.questsLastReset,
              activityLog: nextState.activityLog,
              totalSessions: nextState.totalSessions,
            });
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
    void apiPut('gamification/state', {
      xp: state.xp,
      streak: state.streak,
      longestStreak: state.longestStreak,
      lastStudyDate: state.lastStudyDate,
      lastDailyLoginDate: state.lastDailyLoginDate,
      quests: state.quests,
      questsLastReset: state.questsLastReset,
      activityLog: state.activityLog,
      totalSessions: state.totalSessions,
    }).catch(() => {
      // Ignore transient persistence failures; the next write will retry.
    });
  }, [state, user]);

  const currentLevel = [...LEVELS].reverse().find(l => state.xp >= l.xpRequired) || LEVELS[0];
  const nextLevel = LEVELS.find(l => l.xpRequired > state.xp) || null;
  const xpProgress = nextLevel
    ? ((state.xp - currentLevel.xpRequired) / (nextLevel.xpRequired - currentLevel.xpRequired)) * 100
    : 100;

  const addXP = useCallback((amount: number) => {
    setState(prev => ({ ...prev, xp: prev.xp + amount }));
  }, []);

  const completeQuest = useCallback((questId: string) => {
    setState(prev => {
      const quest = prev.quests.find(q => q.id === questId);
      if (!quest || quest.completed) return prev;
      return {
        ...prev,
        xp: prev.xp + quest.xpReward,
        quests: prev.quests.map(q => q.id === questId ? { ...q, completed: true } : q),
      };
    });
  }, []);

  const logSession = useCallback((minutes: number) => {
    const today = getToday();
    setState(prev => {
      const existingIdx = prev.activityLog.findIndex(a => a.date === today);
      const newLog = [...prev.activityLog];
      if (existingIdx >= 0) {
        newLog[existingIdx] = {
          ...newLog[existingIdx],
          minutes: newLog[existingIdx].minutes + minutes,
          sessions: newLog[existingIdx].sessions + 1,
        };
      } else {
        newLog.push({ date: today, minutes, sessions: 1 });
      }

      const isNewDay = prev.lastStudyDate !== today;
      const wasYesterday = prev.lastStudyDate === new Date(Date.now() - 86400000).toISOString().split('T')[0];

      return {
        ...prev,
        xp: prev.xp + 50,
        streak: isNewDay ? (wasYesterday || prev.streak === 0 ? prev.streak + 1 : 1) : prev.streak,
        lastStudyDate: today,
        activityLog: newLog,
        totalSessions: prev.totalSessions + 1,
      };
    });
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
