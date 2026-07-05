// Perception Widget — 3-layer grade intelligence for dashboard
// Shows descriptive metrics, interpretive narrative, and prescriptive actions

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Brain, TrendingUp, TrendingDown, Minus, AlertCircle, Zap, PlusCircle } from 'lucide-react';
import { apiGet } from '@/lib/api';
import { listCourses } from './gradesApi';
import GradeRing from './GradeRing';
import QuickGradeEntry from './QuickGradeEntry';

interface PerceptionAction {
  type: 'quiz' | 'revise_topic' | 'mock_exam' | 'study_session';
  narrative: string;
  impactEstimate: number;
  route: string;
}

interface PerceptionData {
  descriptive: {
    currentAverage: number;
    accountedWeight: number;
    projectedFinal: number;
    passProbability: number;
    requiredForTarget: number | null;
    targetGrade: number;
  };
  interpretive: {
    trajectory: 'improving' | 'stable' | 'declining' | 'unknown';
    riskLabel: 'safe' | 'borderline' | 'at-risk' | 'critical';
    riskNarrative: string;
    weightBearing: string;
  };
  prescriptive: {
    actions: PerceptionAction[];
    urgency: 'low' | 'medium' | 'high';
  };
}

interface PerceptionWidgetProps {
  courseId?: string;
}

const RISK_COLORS = {
  safe: { bg: 'bg-green-50 dark:bg-green-950/20', border: 'border-green-200 dark:border-green-800/40', text: 'text-green-700 dark:text-green-400', badge: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' },
  borderline: { bg: 'bg-yellow-50 dark:bg-yellow-950/20', border: 'border-yellow-200 dark:border-yellow-800/40', text: 'text-yellow-700 dark:text-yellow-400', badge: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-300' },
  'at-risk': { bg: 'bg-orange-50 dark:bg-orange-950/20', border: 'border-orange-200 dark:border-orange-800/40', text: 'text-orange-700 dark:text-orange-400', badge: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300' },
  critical: { bg: 'bg-red-50 dark:bg-red-950/20', border: 'border-red-200 dark:border-red-800/40', text: 'text-red-700 dark:text-red-400', badge: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300' },
} as const;

const ACTION_ICONS: Record<string, typeof Zap> = {
  quiz: Zap,
  revise_topic: Brain,
  mock_exam: AlertCircle,
  study_session: TrendingUp,
};

export default function PerceptionWidget({ courseId: propCourseId }: PerceptionWidgetProps) {
  const navigate = useNavigate();
  const [data, setData] = useState<PerceptionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [noCourses, setNoCourses] = useState(false);
  const [error, setError] = useState(false);
  const [activeCourseId, setActiveCourseId] = useState<string | undefined>(propCourseId);
  const [sheetOpen, setSheetOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let courseId = propCourseId;

      if (!courseId) {
        const courses = await listCourses();
        if (courses.length === 0) {
          setNoCourses(true);
          setLoading(false);
          return;
        }
        courseId = courses[0].id;
        setActiveCourseId(courseId);
      }

      const res = await apiGet<{ success: boolean; data: PerceptionData }>(
        `grades/courses/${courseId}/perception`
      );
      if (res.success && res.data) {
        setData(res.data as unknown as PerceptionData);
        setError(false);
      } else {
        setError(true);
      }
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [propCourseId]);

  useEffect(() => { void load(); }, [load]);

  if (loading) {
    return (
      <Card className="p-5">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-muted rounded w-1/3" />
          <div className="h-6 bg-muted rounded w-2/3" />
          <div className="h-4 bg-muted rounded w-full" />
        </div>
      </Card>
    );
  }

  if (noCourses || error || !data) {
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <Brain className="w-5 h-5 text-muted-foreground" />
            <h3 className="font-semibold text-foreground">Grade Intelligence</h3>
          </div>
          {!noCourses && (
            <Button size="sm" variant="outline" className="gap-1.5 h-7 px-2.5 text-xs" onClick={() => setSheetOpen(true)}>
              <PlusCircle className="w-3.5 h-3.5" />
              Add grades
            </Button>
          )}
        </div>
        <div className="flex justify-center mb-3">
          <GradeRing current={null} projected={null} target={75} size={160} />
        </div>
        <p className="text-sm text-muted-foreground text-center mb-3">
          {noCourses
            ? 'Import a course outline to start tracking your grades.'
            : 'Could not load grade data. Try refreshing.'}
        </p>
        <div className="flex justify-center gap-2">
          {noCourses ? (
            <Button size="sm" variant="secondary" onClick={() => navigate('/study?tool=grades')}>
              Import course outline
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => void load()}>
              Retry
            </Button>
          )}
        </div>
        <QuickGradeEntry open={sheetOpen} onClose={() => setSheetOpen(false)} onSaved={() => void load()} initialCourseId={activeCourseId} />
      </Card>
    );
  }

  const colors = RISK_COLORS[data.interpretive.riskLabel];
  const TrajectoryIcon = data.interpretive.trajectory === 'improving'
    ? TrendingUp
    : data.interpretive.trajectory === 'declining'
    ? TrendingDown
    : Minus;

  return (
    <Card className={`p-5 ${colors.bg} ${colors.border} border`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <Brain className={`w-5 h-5 ${colors.text}`} />
          <h3 className="font-semibold text-foreground">Grade Intelligence</h3>
        </div>
        <div className="flex items-center gap-2">
          <TrajectoryIcon className={`w-4 h-4 ${
            data.interpretive.trajectory === 'improving' ? 'text-green-600' :
            data.interpretive.trajectory === 'declining' ? 'text-red-600' :
            'text-muted-foreground'
          }`} />
          <Badge className={colors.badge}>
            {data.interpretive.riskLabel.replace('-', ' ').toUpperCase()}
          </Badge>
          <Button size="sm" variant="outline" className="gap-1.5 h-7 px-2.5 text-xs" onClick={() => setSheetOpen(true)}>
            <PlusCircle className="w-3.5 h-3.5" />
            Add grades
          </Button>
        </div>
      </div>

      {/* Grade ring */}
      <div className="flex justify-center mb-3">
        <GradeRing
          current={data.descriptive.currentAverage}
          projected={data.descriptive.projectedFinal}
          target={data.descriptive.targetGrade}
          size={160}
        />
      </div>

      {/* Pass probability pill */}
      <div className="flex justify-center mb-3">
        <span className="text-xs px-3 py-1 rounded-full bg-background/50 text-muted-foreground">
          Pass probability — <strong className="text-foreground">{data.descriptive.passProbability.toFixed(0)}%</strong>
          {data.descriptive.accountedWeight > 0 && (
            <> · {data.descriptive.accountedWeight.toFixed(0)}% of marks in</>
          )}
        </span>
      </div>

      {/* Layer 2: Interpretive — narrative */}
      <div className="mb-3">
        <p className={`text-sm ${colors.text} leading-relaxed`}>
          {data.interpretive.riskNarrative}
        </p>
        <p className="text-xs text-muted-foreground mt-1.5">
          {data.interpretive.weightBearing}
        </p>
      </div>

      {/* Layer 3: Prescriptive — actions */}
      {data.prescriptive.actions.length > 0 && (
        <div className="space-y-2 pt-3 border-t border-border/50">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Recommended next steps
          </p>
          {data.prescriptive.actions.slice(0, 3).map((action, idx) => {
            const Icon = ACTION_ICONS[action.type] || Zap;
            return (
              <Button
                key={idx}
                variant="outline"
                className="w-full justify-start gap-3 h-auto py-2.5 text-left"
                onClick={() => navigate(action.route)}
              >
                <Icon className="w-4 h-4 flex-shrink-0 text-blue-600" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-foreground leading-snug">{action.narrative}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    +{action.impactEstimate}% impact estimate
                  </p>
                </div>
              </Button>
            );
          })}
        </div>
      )}

      <QuickGradeEntry
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        onSaved={() => void load()}
        initialCourseId={activeCourseId}
      />
    </Card>
  );
}
