import { useGame } from '@/contexts/GameContext';
import { motion } from 'framer-motion';
import { Check, Circle } from 'lucide-react';

const DailyQuests = () => {
  const { quests, completeQuest } = useGame();

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="text-foreground mb-4" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>
        Daily Quests
      </div>
      <div className="space-y-3">
        {quests.map((quest, i) => (
          <motion.div
            key={quest.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`flex items-center justify-between p-3 rounded-xl border transition-colors ${
              quest.completed ? 'bg-secondary border-border' : 'border-border hover:bg-secondary cursor-pointer'
            }`}
            onClick={() => !quest.completed && completeQuest(quest.id)}
          >
            <div className="flex items-center gap-3">
              {quest.completed ? (
                <div className="w-5 h-5 rounded-full bg-foreground flex items-center justify-center">
                  <Check className="w-3 h-3 text-background" />
                </div>
              ) : (
                <Circle className="w-5 h-5 text-muted-foreground" />
              )}
              <span className={quest.completed ? 'text-muted-foreground line-through' : 'text-foreground'}>
                {quest.title}
              </span>
            </div>
            <span className="text-muted-foreground">+{quest.xpReward} XP</span>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default DailyQuests;
