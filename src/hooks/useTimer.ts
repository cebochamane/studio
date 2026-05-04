import { useState, useEffect, useRef, useCallback } from 'react';

interface UseTimerReturn {
  minutes: number;
  seconds: number;
  isRunning: boolean;
  isBreak: boolean;
  progress: number;
  start: () => void;
  pause: () => void;
  reset: () => void;
}

export const useTimer = (
  focusMinutes: number = 25,
  breakMinutes: number = 5,
  onComplete?: () => void
): UseTimerReturn => {
  const [isBreak, setIsBreak] = useState(false);
  const totalSeconds = isBreak ? breakMinutes * 60 : focusMinutes * 60;
  const [timeLeft, setTimeLeft] = useState(totalSeconds);
  const [isRunning, setIsRunning] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!isRunning) return;
    intervalRef.current = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(intervalRef.current!);
          setIsRunning(false);
          if (!isBreak) {
            onComplete?.();
            setIsBreak(true);
            return breakMinutes * 60;
          } else {
            setIsBreak(false);
            return focusMinutes * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [isRunning, isBreak, focusMinutes, breakMinutes, onComplete]);

  const start = useCallback(() => setIsRunning(true), []);
  const pause = useCallback(() => setIsRunning(false), []);
  const reset = useCallback(() => {
    setIsRunning(false);
    setIsBreak(false);
    setTimeLeft(focusMinutes * 60);
  }, [focusMinutes]);

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const progress = ((totalSeconds - timeLeft) / totalSeconds) * 100;

  return { minutes, seconds, isRunning, isBreak, progress, start, pause, reset };
};
