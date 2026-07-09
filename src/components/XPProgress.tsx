import { useGame } from '@/contexts/GameContext';
import { motion } from 'framer-motion';
import { LEVELS } from '@/contexts/GameContext';

// Returns colour + label based on which tier group the level falls into
function getTierStyle(level: number): { bar: string; badge: string; label: string } {
  if (level >= 16) return { bar: 'bg-purple-500',  badge: 'bg-purple-500/15 text-purple-400 border-purple-500/30', label: 'Elite' };
  if (level >= 11) return { bar: 'bg-amber-400',   badge: 'bg-amber-400/15 text-amber-400 border-amber-400/30',   label: 'Gold' };
  if (level >= 6)  return { bar: 'bg-sky-400',     badge: 'bg-sky-400/15 text-sky-400 border-sky-400/30',         label: 'Silver' };
  return              { bar: 'bg-orange-400',  badge: 'bg-orange-400/15 text-orange-400 border-orange-400/30', label: 'Bronze' };
}

const XPProgress = () => {
  const { xp, level, nextLevel, xpProgress } = useGame();
  const tier = getTierStyle(level.level);
  const isMaxLevel = level.level === LEVELS[LEVELS.length - 1].level;

  return (
    <div className="bg-card border border-border rounded-2xl p-6">
      <div className="flex items-start justify-between gap-3 mb-1">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex items-center justify-center rounded-full w-9 h-9 text-sm font-bold border"
              style={{ fontVariantNumeric: 'tabular-nums' }}
              aria-label={`Level ${level.level}`}
            >
              <span className={`w-full h-full rounded-full flex items-center justify-center ${tier.badge}`}>
                {level.level}
              </span>
            </span>
            <span className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>
              {level.title}
            </span>
          </div>
        </div>
        <span className={`text-xs font-semibold px-2.5 py-1 rounded-full border ${tier.badge}`}>
          {tier.label}
        </span>
      </div>

      <div className="text-muted-foreground text-sm mb-4 pl-11">
        {xp.toLocaleString()} XP
        {!isMaxLevel && nextLevel && ` · ${(nextLevel.xpRequired - xp).toLocaleString()} to go`}
        {isMaxLevel && ' · Maximum level reached'}
      </div>

      <div className="w-full h-2.5 bg-secondary rounded-full overflow-hidden">
        <motion.div
          className={`h-full rounded-full ${tier.bar}`}
          initial={{ width: 0 }}
          animate={{ width: `${isMaxLevel ? 100 : xpProgress}%` }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
      </div>

      {!isMaxLevel && nextLevel && (
        <div className="flex justify-between mt-2 text-xs text-muted-foreground">
          <span>Lvl {level.level}</span>
          <span>Lvl {nextLevel.level} — {nextLevel.title}</span>
        </div>
      )}
    </div>
  );
};

export default XPProgress;
