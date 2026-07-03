import { useGame } from '@/contexts/GameContext';
import { useMemo } from 'react';

const StreakHeatmap = () => {
  const { activityLog } = useGame();

  const weeks = useMemo(() => {
    const today = new Date();
    const days: { date: string; level: number }[] = [];

    for (let i = 90; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const activity = activityLog.find(a => a.date === dateStr);
      let level = 0;
      if (activity) {
        if (activity.minutes >= 60) level = 3;
        else if (activity.minutes >= 25) level = 2;
        else level = 1;
      }
      days.push({ date: dateStr, level });
    }

    const result: typeof days[] = [];
    for (let i = 0; i < days.length; i += 7) {
      result.push(days.slice(i, i + 7));
    }
    return result;
  }, [activityLog]);

  const getColor = (level: number) => {
    switch (level) {
      case 0: return 'bg-secondary';
      case 1: return 'bg-muted-foreground/30';
      case 2: return 'bg-muted-foreground/60';
      case 3: return 'bg-foreground';
      default: return 'bg-secondary';
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-4 sm:p-6">
      <div className="text-foreground mb-4 text-lg sm:text-xl" style={{ fontFamily: "'Lora', serif", fontWeight: 500 }}>
        Activity
      </div>
      <div className="overflow-x-auto -mx-1 px-1 pb-1">
        <div className="flex gap-1 w-max">
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-1">
              {week.map((day) => (
                <div
                  key={day.date}
                  className={`w-3 h-3 sm:w-3.5 sm:h-3.5 rounded-sm ${getColor(day.level)} transition-colors`}
                  title={`${day.date}: Level ${day.level}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3 text-xs text-muted-foreground">
        <span>Less</span>
        <div className="w-3 h-3 rounded-sm bg-secondary" />
        <div className="w-3 h-3 rounded-sm bg-muted-foreground/30" />
        <div className="w-3 h-3 rounded-sm bg-muted-foreground/60" />
        <div className="w-3 h-3 rounded-sm bg-foreground" />
        <span>More</span>
      </div>
    </div>
  );
};

export default StreakHeatmap;
