// APS Tracker Widget — shows current APS, projected APS, target, and gap
// Designed for high school learners tracking university admission readiness

import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Target, TrendingUp, Award, AlertCircle } from 'lucide-react';
import { getCurrentAPS, setAPSTarget, type APSResponse } from './apsApi';

export default function APSTracker() {
  const [data, setData] = useState<APSResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [targetInput, setTargetInput] = useState('');
  const [showTargetInput, setShowTargetInput] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const result = await getCurrentAPS();
        setData(result);
        if (result.latestSnapshot?.targetAPS) {
          setTargetInput(String(result.latestSnapshot.targetAPS));
        }
      } catch {
        // APS unavailable
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const handleSetTarget = async () => {
    const val = Number(targetInput);
    if (isNaN(val) || val < 0 || val > 49) return;
    const ok = await setAPSTarget(val);
    if (ok && data?.latestSnapshot) {
      setData({ ...data, latestSnapshot: { ...data.latestSnapshot, targetAPS: val } });
    }
    setShowTargetInput(false);
  };

  if (loading) {
    return (
      <Card className="p-5">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-muted rounded w-1/3" />
          <div className="h-8 bg-muted rounded w-1/2" />
        </div>
      </Card>
    );
  }

  // Not a high school user or no APS data
  if (!data?.aps) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-2 mb-2">
          <Award className="w-5 h-5 text-muted-foreground" />
          <h3 className="font-semibold text-foreground">APS Tracker</h3>
        </div>
        <p className="text-sm text-muted-foreground">
          {data?.message || 'APS tracking is available for high school learners.'}
        </p>
      </Card>
    );
  }

  const { aps, projection, latestSnapshot } = data;
  const currentAPS = projection?.currentAPS ?? aps.totalAPS;
  const targetAPS = latestSnapshot?.targetAPS ?? null;
  const gap = targetAPS !== null ? Math.max(0, targetAPS - currentAPS) : null;

  return (
    <Card className="p-5">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-blue-600" />
          <h3 className="font-semibold text-foreground">APS Tracker</h3>
        </div>
        <span className="text-xs text-muted-foreground">{aps.subjectCount} subjects</span>
      </div>

      {/* APS Score Grid */}
      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="text-center p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
          <p className="text-xs text-muted-foreground">Current</p>
          <p className="text-2xl font-bold text-blue-600">{currentAPS}</p>
          <p className="text-xs text-muted-foreground">/ {aps.maxAPS}</p>
        </div>
        <div className="text-center p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
          <p className="text-xs text-muted-foreground">Projected</p>
          <p className="text-2xl font-bold text-green-600">{projection?.projectedAPS ?? currentAPS}</p>
          <p className="text-xs text-muted-foreground">/ {aps.maxAPS}</p>
        </div>
        <div className="text-center p-3 bg-purple-50 dark:bg-purple-950/20 rounded-lg">
          <p className="text-xs text-muted-foreground">Target</p>
          {targetAPS !== null ? (
            <>
              <p className="text-2xl font-bold text-purple-600">{targetAPS}</p>
              <p className="text-xs text-muted-foreground">/ {aps.maxAPS}</p>
            </>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="text-xs"
              onClick={() => setShowTargetInput(true)}
            >
              Set
            </Button>
          )}
        </div>
      </div>

      {/* Gap indicator */}
      {gap !== null && gap > 0 && (
        <div className="flex items-center gap-2 p-2 bg-amber-50 dark:bg-amber-950/20 rounded-lg mb-3">
          <AlertCircle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <p className="text-sm text-amber-700 dark:text-amber-400">
            You need {gap} more APS point{gap !== 1 ? 's' : ''} to reach your target.
          </p>
        </div>
      )}

      {gap !== null && gap === 0 && (
        <div className="flex items-center gap-2 p-2 bg-green-50 dark:bg-green-950/20 rounded-lg mb-3">
          <TrendingUp className="w-4 h-4 text-green-600 flex-shrink-0" />
          <p className="text-sm text-green-700 dark:text-green-400">
            You're on track for your APS target!
          </p>
        </div>
      )}

      {/* Subject breakdown */}
      <div className="space-y-1 mb-3">
        {aps.subjects.map((s, idx) => (
          <div key={idx} className="flex items-center justify-between text-sm">
            <span className="text-foreground truncate">{s.subject}</span>
            <span className="text-muted-foreground ml-2 flex-shrink-0">
              {s.percentage.toFixed(0)}% → APS {s.apsLevel}
            </span>
          </div>
        ))}
      </div>

      {/* Set target input */}
      {showTargetInput && (
        <div className="flex items-center gap-2 mt-2">
          <input
            type="number"
            min={0}
            max={49}
            value={targetInput}
            onChange={e => setTargetInput(e.target.value)}
            className="w-20 px-2 py-1 text-sm border rounded"
            placeholder="Target"
          />
          <Button size="sm" onClick={handleSetTarget}>Save</Button>
          <Button size="sm" variant="ghost" onClick={() => setShowTargetInput(false)}>Cancel</Button>
        </div>
      )}

      {!showTargetInput && targetAPS !== null && (
        <Button
          variant="ghost"
          size="sm"
          className="text-xs mt-1"
          onClick={() => setShowTargetInput(true)}
        >
          <Target className="w-3 h-3 mr-1" />
          Change target
        </Button>
      )}
    </Card>
  );
}
