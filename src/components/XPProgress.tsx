import { useGame } from '@/contexts/GameContext';
import { motion } from 'framer-motion';

const XPProgress = () => {
  const { xp, level, nextLevel, xpProgress } = useGame();

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="flex items-center justify-between mb-1">
        <div className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>
          Level {level.level} — {level.title}
        </div>
      </div>
      <div className="text-muted-foreground mb-4">
        {xp.toLocaleString()} XP
        {nextLevel && ` / ${nextLevel.xpRequired.toLocaleString()} XP`}
      </div>
      <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
        <motion.div
          className="h-full bg-foreground rounded-full"
          initial={{ width: 0 }}
          animate={{ width: `${xpProgress}%` }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
        />
      </div>
      {nextLevel && (
        <div className="text-muted-foreground mt-2">
          {nextLevel.xpRequired - xp} XP to Level {nextLevel.level} — {nextLevel.title}
        </div>
      )}
    </div>
  );
};

export default XPProgress;
