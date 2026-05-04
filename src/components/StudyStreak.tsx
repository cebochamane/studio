import { useGame } from '@/contexts/GameContext';
import { motion } from 'framer-motion';
import { Flame } from 'lucide-react';

const StudyStreak = () => {
  const { streak } = useGame();

  return (
    <div className="bg-card border border-border rounded-2xl p-6 flex items-center gap-4">
      <motion.div
        animate={{ scale: [1, 1.1, 1] }}
        transition={{ repeat: Infinity, duration: 2 }}
      >
        <Flame className="w-10 h-10 text-foreground" />
      </motion.div>
      <div>
        <div className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
          {streak} day{streak !== 1 ? 's' : ''}
        </div>
        <div className="text-muted-foreground">
          Study streak
        </div>
      </div>
    </div>
  );
};

export default StudyStreak;
