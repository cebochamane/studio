import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';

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
  lastStudyDate: string | null;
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
  lastStudyDate: null,
  quests: generateDailyQuests(),
  questsLastReset: getToday(),
  activityLog: [],
  totalSessions: 0,
};

export const GameProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<GameState>(() => {
    const stored = localStorage.getItem('uhambo_game');
    if (stored) {
      const parsed = JSON.parse(stored) as GameState;
      // Reset quests if day changed
      if (parsed.questsLastReset !== getToday()) {
        parsed.quests = generateDailyQuests();
        parsed.questsLastReset = getToday();
      }
      // Check streak
      if (parsed.lastStudyDate) {
        const last = new Date(parsed.lastStudyDate);
        const now = new Date(getToday());
        const diff = (now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24);
        if (diff > 1) parsed.streak = 0;
      }
      return parsed;
    }
    return defaultState;
  });

  useEffect(() => {
    localStorage.setItem('uhambo_game', JSON.stringify(state));
  }, [state]);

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
    localStorage.removeItem('uhambo_game');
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
