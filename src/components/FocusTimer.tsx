import { useTimer } from '@/hooks/useTimer';
import { useGame } from '@/contexts/GameContext';
import { motion, AnimatePresence } from 'framer-motion';
import { useState } from 'react';
import { Play, Pause, RotateCcw } from 'lucide-react';

const FocusTimer = () => {
  const { logSession } = useGame();
  const [showComplete, setShowComplete] = useState(false);

  const handleComplete = () => {
    logSession(25);
    setShowComplete(true);
    setTimeout(() => setShowComplete(false), 3000);
  };

  const { minutes, seconds, isRunning, isBreak, progress, start, pause, reset } = useTimer(25, 5, handleComplete);

  const circumference = 2 * Math.PI * 90;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="bg-card border border-border rounded-2xl p-5 flex flex-col items-center min-h-[280px] h-full justify-center">
      <div className="text-muted-foreground mb-4">
        {isBreak ? 'Break Time' : 'Focus Session'}
      </div>

      <div className="relative w-full max-w-[180px] aspect-square mb-4">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="90" fill="none" stroke="hsl(var(--border))" strokeWidth="4" />
          <motion.circle
            cx="100" cy="100" r="90" fill="none"
            stroke="hsl(var(--foreground))"
            strokeWidth="4"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            initial={false}
            animate={{ strokeDashoffset }}
            transition={{ duration: 0.5 }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-foreground" style={{ fontFamily: "'Geist', sans-serif", fontSize: '48px', fontWeight: 300 }}>
            {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {!isRunning ? (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={start}
            className="bg-primary text-primary-foreground px-6 py-3 rounded-full flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Play className="w-4 h-4" />
            Start
          </motion.button>
        ) : (
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={pause}
            className="bg-primary text-primary-foreground px-6 py-3 rounded-full flex items-center gap-2 hover:opacity-80 transition-opacity"
          >
            <Pause className="w-4 h-4" />
            Pause
          </motion.button>
        )}
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={reset}
          className="border border-border text-foreground px-4 py-3 rounded-full hover:bg-secondary transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </motion.button>
      </div>

      <AnimatePresence>
        {showComplete && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mt-4 text-foreground"
          >
            +50 XP earned!
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default FocusTimer;
