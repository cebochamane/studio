import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { GripVertical, LayoutGrid, Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import XPProgress from '@/components/XPProgress';
import StudyStreak from '@/components/StudyStreak';
import DailyQuests from '@/components/DailyQuests';
import FocusTimer from '@/components/FocusTimer';
import StudyPlanner from '@/components/StudyPlanner';
import DailyReturnFeed from '@/features/dashboard/DailyReturnFeed';
import PerceptionWidget from '@/features/grades/PerceptionWidget';
import RivalryCard from '@/features/leagues/RivalryCard';
import APSTracker from '@/features/aps/APSTracker';
import { getDashboardLayout, saveDashboardLayout } from '@/features/persistence/persistenceApi';

export type DashboardWidgetId =
  | 'overview'
  | 'xp'
  | 'workspace'
  | 'streak'
  | 'quests'
  | 'focus'
  | 'planner'
  | 'daily_feed'
  | 'perception'
  | 'rivalry'
  | 'aps_tracker';

export interface DashboardWidgetDefinition {
  id: DashboardWidgetId;
  title: string;
  description: string;
  render: () => JSX.Element;
}

export const DEFAULT_DASHBOARD_LAYOUT: DashboardWidgetId[] = [
  'daily_feed',
  'overview',
  'perception',
  'xp',
  'rivalry',
  'workspace',
  'streak',
  'quests',
];

export const DASHBOARD_LAYOUT_STORAGE_KEY = 'uhambo_dashboard_layout_v2';

const widgetOrder: DashboardWidgetId[] = [
  'daily_feed',
  'overview',
  'perception',
  'aps_tracker',
  'xp',
  'rivalry',
  'workspace',
  'streak',
  'quests',
  'focus',
  'planner',
];

const isWidgetId = (value: string): value is DashboardWidgetId =>
  widgetOrder.includes(value as DashboardWidgetId);

export function normalizeDashboardLayout(rawValue: string | null): DashboardWidgetId[] {
  if (!rawValue) {
    return DEFAULT_DASHBOARD_LAYOUT;
  }

  try {
    const parsed = JSON.parse(rawValue) as unknown;
    if (!Array.isArray(parsed)) {
      return DEFAULT_DASHBOARD_LAYOUT;
    }

    const seen = new Set<DashboardWidgetId>();
    const result = parsed
      .filter((item): item is string => typeof item === 'string')
      .filter(isWidgetId)
      .filter(item => {
        if (seen.has(item)) return false;
        seen.add(item);
        return true;
      }) as DashboardWidgetId[];

    for (const defaultWidget of DEFAULT_DASHBOARD_LAYOUT) {
      if (!result.includes(defaultWidget)) {
        result.push(defaultWidget);
      }
    }

    return result.length > 0 ? result : DEFAULT_DASHBOARD_LAYOUT;
  } catch {
    return DEFAULT_DASHBOARD_LAYOUT;
  }
}

export function addDashboardWidget(
  layout: DashboardWidgetId[],
  widgetId: DashboardWidgetId
): DashboardWidgetId[] {
  if (layout.includes(widgetId)) {
    return layout;
  }

  return [...layout, widgetId];
}

export function removeDashboardWidget(
  layout: DashboardWidgetId[],
  widgetId: DashboardWidgetId
): DashboardWidgetId[] {
  const next = layout.filter(item => item !== widgetId);
  return next.length > 0 ? next : DEFAULT_DASHBOARD_LAYOUT;
}

export function moveDashboardWidget(
  layout: DashboardWidgetId[],
  fromId: DashboardWidgetId,
  toId: DashboardWidgetId
): DashboardWidgetId[] {
  if (fromId === toId) {
    return layout;
  }

  const fromIndex = layout.indexOf(fromId);
  const toIndex = layout.indexOf(toId);
  if (fromIndex < 0 || toIndex < 0) {
    return layout;
  }

  const next = [...layout];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

const DashboardBuilder = () => {
  const { user } = useAuth();
  const { level, xp, streak } = useGame();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [draggedWidget, setDraggedWidget] = useState<DashboardWidgetId | null>(null);
  const [layout, setLayout] = useState<DashboardWidgetId[]>(DEFAULT_DASHBOARD_LAYOUT);
  const hydratedRef = useRef(false);

  useEffect(() => {
    hydratedRef.current = false;
    if (!user) {
      setLayout(DEFAULT_DASHBOARD_LAYOUT);
      hydratedRef.current = true;
      return;
    }

    const load = async () => {
      try {
        const saved = await getDashboardLayout();
        const next = saved.length > 0 ? normalizeDashboardLayout(JSON.stringify(saved)) : DEFAULT_DASHBOARD_LAYOUT;
        setLayout(next);
      } catch {
        setLayout(DEFAULT_DASHBOARD_LAYOUT);
      } finally {
        hydratedRef.current = true;
      }
    };

    void load();
  }, [user]);

  useEffect(() => {
    if (!user || !hydratedRef.current) return;
    void saveDashboardLayout(layout).catch(() => {
      // Keep the current layout in memory if persistence is temporarily unavailable.
    });
  }, [layout, user]);

  const widgetCatalog: Record<DashboardWidgetId, DashboardWidgetDefinition> = useMemo(() => ({
    overview: {
      id: 'overview',
      title: 'Overview',
      description: 'Your quick snapshot and main shortcuts.',
      render: () => (
        <Card className="p-5 h-full">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-sm text-muted-foreground">Today</p>
              <h2 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '24px', fontWeight: 500 }}>
                Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
              </h2>
              <p className="text-muted-foreground mt-2" style={{ fontSize: '15px' }}>
                {user?.educationLevel === 'high_school'
                  ? (user.gradeLevel ? `Grade ${user.gradeLevel}${user.institutionName ? ` at ${user.institutionName}` : ''}` : 'Ready to study?')
                  : (user?.studyField ? `Studying ${user.studyField}` : 'Ready to study?')}
                {' · '}Keep the momentum going.
              </p>
            </div>
            <Sparkles className="w-5 h-5 text-muted-foreground" />
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={() => navigate('/study')}>Open Study Workspace</Button>
            <Button variant="secondary" onClick={() => navigate('/chat')}>Open AI Chat</Button>
            <Button variant="secondary" onClick={() => navigate('/mock-tests')}>Mock Test</Button>
            <Button variant="secondary" onClick={() => navigate('/flashcards?mode=review')}>Flashcards</Button>
          </div>
        </Card>
      ),
    },
    xp: {
      id: 'xp',
      title: 'XP Progress',
      description: 'Your current level and XP progression.',
      render: () => <XPProgress />,
    },
    workspace: {
      id: 'workspace',
      title: 'Workspace Shortcut',
      description: 'Jump straight into the full study area.',
      render: () => (
        <Card className="p-5 h-full flex flex-col gap-4 justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Study workspace</p>
            <div className="text-foreground mt-1" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>
              Full focus, capture, revision, and review tools.
            </div>
          </div>
          <div className="flex gap-3 flex-wrap">
            <Button onClick={() => navigate('/study')}>Open Workspace</Button>
            <Button variant="secondary" onClick={() => navigate('/leagues')}>View Leagues</Button>
          </div>
        </Card>
      ),
    },
    streak: {
      id: 'streak',
      title: 'Study Streak',
      description: 'Track your current streak at a glance.',
      render: () => <StudyStreak />,
    },
    quests: {
      id: 'quests',
      title: 'Daily Quests',
      description: 'Click tasks to earn XP and build momentum.',
      render: () => <DailyQuests />,
    },
    focus: {
      id: 'focus',
      title: 'Focus Timer',
      description: 'A Pomodoro-style timer for deep work.',
      render: () => <FocusTimer />,
    },
    planner: {
      id: 'planner',
      title: 'Study Planner',
      description: 'Track your own study goals and progress.',
      render: () => <StudyPlanner />,
    },
    daily_feed: {
      id: 'daily_feed',
      title: 'Academic Pulse',
      description: 'See what changed since your last visit.',
      render: () => <DailyReturnFeed />,
    },
    perception: {
      id: 'perception',
      title: 'Grade Intelligence',
      description: '3-layer insight: what is happening, what it means, what to do.',
      render: () => <PerceptionWidget />,
    },
    rivalry: {
      id: 'rivalry',
      title: 'League Rivals',
      description: 'See who is chasing you and who you can overtake.',
      render: () => <RivalryCard currentUserId={user?.id || ''} />,
    },
    aps_tracker: {
      id: 'aps_tracker',
      title: 'APS Tracker',
      description: 'Track your Admission Point Score for university applications.',
      render: () => <APSTracker />,
    },
  }), [navigate, user?.name, user?.studyField, user?.id, user?.educationLevel, user?.gradeLevel, user?.institutionName]);

  const availableWidgets = widgetOrder.filter(widgetId => !layout.includes(widgetId));

  const resetLayout = () => {
    setLayout(DEFAULT_DASHBOARD_LAYOUT);
    setDraggedWidget(null);
  };

  const handleDrop = (targetId: DashboardWidgetId) => {
    if (!draggedWidget) return;
    setLayout(current => moveDashboardWidget(current, draggedWidget, targetId));
    setDraggedWidget(null);
  };

  return (
    <div className="space-y-6">
      <Card className="p-5 border-dashed">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm text-muted-foreground">Customize your dashboard</p>
            <h2 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '22px', fontWeight: 500 }}>
              Add, remove, and reorder the widgets you want to see first.
            </h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant={isEditing ? 'default' : 'secondary'} onClick={() => setIsEditing(value => !value)}>
              {isEditing ? 'Done editing' : 'Customize layout'}
            </Button>
            <Button variant="secondary" onClick={resetLayout} className="gap-2">
              <RotateCcw className="w-4 h-4" />
              Reset
            </Button>
          </div>
        </div>
      </Card>

      {isEditing && availableWidgets.length > 0 && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-4 text-foreground font-medium">
            <LayoutGrid className="w-4 h-4" />
            Available widgets to add
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {availableWidgets.map(widgetId => {
              const widget = widgetCatalog[widgetId];
              return (
                <motion.div
                  key={widget.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="border border-border rounded-2xl p-4 bg-secondary/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-foreground font-medium">{widget.title}</div>
                      <p className="text-sm text-muted-foreground mt-1">{widget.description}</p>
                    </div>
                    <Button size="sm" onClick={() => setLayout(current => addDashboardWidget(current, widget.id))} className="gap-2">
                      <Plus className="w-4 h-4" />
                      Add
                    </Button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Two-column masonry: odd-index → left, even-index → right */}
      <div className="hidden md:flex gap-4">
        {[layout.filter((_, i) => i % 2 === 0), layout.filter((_, i) => i % 2 === 1)].map((col, colIdx) => (
          <div key={colIdx} className="flex-1 flex flex-col gap-4">
            {col.map(widgetId => {
              const widget = widgetCatalog[widgetId];
              return (
                <motion.div
                  key={widget.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  draggable={isEditing}
                  onDragStart={() => setDraggedWidget(widget.id)}
                  onDragOver={event => event.preventDefault()}
                  onDrop={() => handleDrop(widget.id)}
                  className="relative"
                >
                  {isEditing && (
                    <div className="absolute right-3 top-3 z-10 flex items-center gap-2 rounded-full border border-border bg-background/95 px-3 py-1 text-xs text-muted-foreground shadow-sm">
                      <GripVertical className="w-4 h-4" />
                      Drag
                      <button
                        type="button"
                        onClick={() => setLayout(current => removeDashboardWidget(current, widget.id))}
                        className="ml-1 rounded-full p-1 text-muted-foreground hover:text-foreground"
                        aria-label={`Remove ${widget.title}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  {widget.render()}
                </motion.div>
              );
            })}
          </div>
        ))}
      </div>
      {/* Single column on mobile */}
      <div className="flex flex-col gap-4 md:hidden">
        {layout.map(widgetId => {
          const widget = widgetCatalog[widgetId];
          return (
            <motion.div
              key={widget.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative"
            >
              {widget.render()}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

export default DashboardBuilder;
