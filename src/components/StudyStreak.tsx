import { useGame } from '@/contexts/GameContext';
import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';

const StudyStreak = ({ compact = false }: { compact?: boolean }) => {
  const { streak } = useGame();

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <Flame className="w-3.5 h-3.5 text-foreground shrink-0" />
        <span className="text-body-sm text-foreground font-medium">{streak}d streak</span>
      </div>
    );
  }

  return (
    <div className="bg-card border border-border rounded-2xl p-6 flex items-center gap-4">
      <motion.div
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ repeat: Infinity, duration: 2 }}
      >
        <Flame className="w-10 h-10 text-foreground" />
      </motion.div>
      <div>
        <div className="text-foreground font-serif text-title">
          {streak} day{streak !== 1 ? 's' : ''}
        </div>
        <div className="text-muted-foreground text-body-sm">Study streak</div>
      </div>
    </div>
  );
};

export default StudyStreak;
