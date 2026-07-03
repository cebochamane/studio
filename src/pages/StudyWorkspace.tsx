import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '@/components/Navbar';
import FocusTimer from '@/components/FocusTimer';
import DailyQuests from '@/components/DailyQuests';
import XPProgress from '@/components/XPProgress';
import StudyStreak from '@/components/StudyStreak';
import StudyPlanner from '@/components/StudyPlanner';
import ChatPage from '@/features/chat/ChatPage';
import NotesPage from '@/features/notes/NotesPage';
import SourcesPage from '@/features/sources/SourcesPage';
import FlashcardsPage from '@/features/flashcards/FlashcardsPage';
import MockTestPage from '@/features/mock-tests/MockTestPage';
import PodcastStudioPage from '@/features/podcasts/PodcastStudioPage';
import GradesPage from '@/features/grades/GradesPage';
import { useAuth } from '@/contexts/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  MessageSquareText,
  NotebookPen,
  ScanSearch,
  BookOpen,
  Presentation,
  Podcast,
  BarChart2,
  Timer,
  Target,
  ChevronRight,
  X,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

type Tool = 'overview' | 'chat' | 'notes' | 'sources' | 'flashcards' | 'mock-tests' | 'podcasts' | 'grades';

// ─── Sidebar config ───────────────────────────────────────────────────────────

const TOOLS: { id: Tool; label: string; Icon: React.ElementType; desc: string }[] = [
  { id: 'chat',       label: 'AI Chat',        Icon: MessageSquareText, desc: 'Ask questions from your notes' },
  { id: 'notes',      label: 'Notes',          Icon: NotebookPen,       desc: 'Capture and organise ideas'   },
  { id: 'sources',    label: 'Sources',        Icon: ScanSearch,        desc: 'PDFs, links, transcripts'     },
  { id: 'flashcards', label: 'Flashcards',     Icon: BookOpen,          desc: 'Spaced repetition review'     },
  { id: 'mock-tests', label: 'Mock Tests',     Icon: Presentation,      desc: 'AI-generated practice tests'  },
  { id: 'podcasts',   label: 'Podcast Studio', Icon: Podcast,           desc: 'Turn lectures into audio'     },
  { id: 'grades',     label: 'Grades',         Icon: BarChart2,         desc: 'Track marks and forecast grade'},
];

// ─── Overview panel ───────────────────────────────────────────────────────────

const OverviewPanel = ({
  onOpenTool,
  embedded = true,
}: {
  onOpenTool: (t: Tool) => void;
  embedded?: boolean;
}) => {
  const { user } = useAuth();
  const firstName = user?.firstName || user?.name?.split(' ')[0] || 'there';

  return (
    <div className={embedded ? 'h-full flex flex-col p-6 gap-5 overflow-y-auto' : 'p-5 flex flex-col gap-5'}>
      {/* Greeting */}
      <div className={embedded ? 'shrink-0' : ''}>
        <p className="text-label uppercase tracking-[0.10em] text-muted-foreground mb-0.5">Study workspace</p>
        <h1 className="font-serif text-title text-foreground">
          Hey {firstName}. What are we working on?
        </h1>
      </div>

      {/* Widgets */}
      <div className={embedded ? 'grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 min-h-0' : 'grid grid-cols-1 gap-4'}>
        {/* Focus timer */}
        <div className={embedded ? 'flex flex-col min-h-0 overflow-hidden' : ''}>
          <p className="text-label uppercase tracking-[0.10em] text-muted-foreground mb-2 flex items-center gap-1.5 shrink-0">
            <Timer className="w-3 h-3" /> Focus timer
          </p>
          <div className={embedded ? 'flex-1 min-h-0 overflow-hidden' : ''}>
            <FocusTimer />
          </div>
        </div>

        {/* Study planner */}
        <div className={embedded ? 'flex flex-col min-h-0' : ''}>
          <p className="text-label uppercase tracking-[0.10em] text-muted-foreground mb-2">Planner</p>
          <div className={embedded ? 'flex-1 overflow-y-auto min-h-0' : ''}>
            <StudyPlanner />
          </div>
        </div>

        {/* Daily quests */}
        <div className={embedded ? 'flex flex-col min-h-0' : ''}>
          <p className="text-label uppercase tracking-[0.10em] text-muted-foreground mb-2 flex items-center gap-1.5">
            <Target className="w-3 h-3" /> Daily quests
          </p>
          <div className={embedded ? 'flex-1 overflow-y-auto min-h-0' : ''}>
            <DailyQuests />
          </div>
        </div>
      </div>

      {/* Quick-launch row */}
      <div className={embedded ? 'shrink-0' : ''}>
        <p className="text-label uppercase tracking-[0.10em] text-muted-foreground mb-2.5">Jump to a tool</p>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {TOOLS.map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => onOpenTool(id)}
              className="flex flex-col items-center gap-1.5 p-3 border border-border rounded-xl hover:bg-secondary transition-colors group"
            >
              <div className="w-8 h-8 rounded-lg bg-secondary flex items-center justify-center group-hover:bg-background transition-colors border border-border">
                <Icon className="w-3.5 h-3.5 text-foreground" />
              </div>
              <span className="text-micro text-muted-foreground group-hover:text-foreground transition-colors text-center leading-tight">{label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

// ─── Component ────────────────────────────────────────────────────────────────

const VALID_TOOLS = new Set<Tool>(['overview', 'chat', 'notes', 'sources', 'flashcards', 'mock-tests', 'podcasts', 'grades']);

const StudyWorkspace = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const toolParam = searchParams.get('tool') as Tool | null;
  const [activeTool, setActiveTool] = useState<Tool>(
    toolParam && VALID_TOOLS.has(toolParam) ? toolParam : 'overview'
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeConfig = TOOLS.find(t => t.id === activeTool);
  const allNav = [{ id: 'overview' as Tool, label: 'Overview', Icon: LayoutDashboard }, ...TOOLS];
  const breadcrumb = activeTool === 'overview' ? 'Overview' : (activeConfig?.label ?? '');

  const handleNav = (id: Tool) => {
    setActiveTool(id);
    setSidebarOpen(false);
    if (id === 'overview') {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tool: id }, { replace: true });
    }
  };

  const renderTool = (embedded: boolean) => {
    switch (activeTool) {
      case 'overview':   return <OverviewPanel onOpenTool={setActiveTool} embedded={embedded} />;
      case 'chat':       return <ChatPage embedded={embedded} />;
      case 'notes':      return <NotesPage embedded={embedded} />;
      case 'sources':    return <SourcesPage embedded={embedded} />;
      case 'flashcards': return <FlashcardsPage embedded={embedded} />;
      case 'mock-tests': return <MockTestPage embedded={embedded} />;
      case 'podcasts':   return <PodcastStudioPage embedded={embedded} />;
      case 'grades':     return <GradesPage embedded={embedded} />;
    }
  };

  return (
    <div className="flex flex-col min-h-[100dvh] lg:h-[100dvh] lg:overflow-hidden bg-background">
      <Navbar />

      {/* ── MOBILE DRAWER ───────────────────────────────────── */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-background/80 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-50 w-64 bg-background border-r border-border flex flex-col overflow-hidden h-full">
            <div className="p-4 border-b border-border shrink-0 flex items-center justify-between">
              <span className="text-body-sm font-medium text-foreground">Workspace</span>
              <button onClick={() => setSidebarOpen(false)} className="p-1.5 text-muted-foreground hover:text-foreground rounded-lg">
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
              {allNav.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => handleNav(id)}
                  className={[
                    'w-full flex items-center gap-3 px-3 py-3 rounded-lg transition-colors text-left',
                    activeTool === id
                      ? 'bg-foreground text-background'
                      : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                  ].join(' ')}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="text-body-sm">{label}</span>
                </button>
              ))}
            </nav>
            <div className="border-t border-border p-4 shrink-0 space-y-2">
              <XPProgress />
              <StudyStreak compact />
            </div>
          </aside>
        </div>
      )}

      <div className="flex flex-1 lg:overflow-hidden lg:min-h-0">
        {/* ── DESKTOP SIDEBAR ─────────────────────────────────── */}
        <aside className="hidden lg:flex w-52 shrink-0 border-r border-border flex-col overflow-hidden bg-background">
          <div className="p-3 border-b border-border shrink-0">
            <button
              onClick={() => handleNav('overview')}
              className={[
                'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition-colors text-left',
                activeTool === 'overview'
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
              ].join(' ')}
            >
              <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
              <span className="text-body-sm font-medium">Overview</span>
            </button>
          </div>
          <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
            <p className="text-micro uppercase tracking-[0.10em] text-muted-foreground/60 px-2 mb-2 pt-1">Tools</p>
            {TOOLS.map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => handleNav(id)}
                className={[
                  'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg transition-colors text-left group',
                  activeTool === id
                    ? 'bg-secondary text-foreground'
                    : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground',
                ].join(' ')}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="text-body-sm flex-1 truncate">{label}</span>
                {activeTool === id && <ChevronRight className="w-3 h-3 shrink-0 opacity-40" />}
              </button>
            ))}
          </nav>
          <div className="border-t border-border p-3 shrink-0 space-y-2">
            <p className="text-micro uppercase tracking-[0.10em] text-muted-foreground/60 px-1">Progress</p>
            <div className="px-1"><XPProgress /></div>
            <div className="px-1"><StudyStreak compact /></div>
          </div>
        </aside>

        {/* ── MAIN ────────────────────────────────────────────── */}
        <main className="flex-1 min-w-0 flex flex-col lg:overflow-hidden">
          {/* Breadcrumb bar — sticky on mobile/tablet so it stays visible while scrolling */}
          <div className="sticky top-[58px] landscape:top-[40px] lg:static z-20 h-11 landscape:h-9 border-b border-border flex items-center px-4 gap-2 shrink-0 bg-background">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 -ml-1 text-muted-foreground hover:text-foreground rounded-md"
              aria-label="Open menu"
            >
              <LayoutDashboard className="w-4 h-4" />
            </button>
            <span className="text-body-sm text-muted-foreground hidden lg:inline">Workspace</span>
            <span className="text-muted-foreground/40 text-body-sm hidden lg:inline">/</span>
            <span className="text-body-sm text-foreground font-medium truncate">{breadcrumb}</span>
          </div>

          {/* ── MOBILE + TABLET: natural-height scrollable content ──── */}
          <div className="lg:hidden pb-20 landscape:pb-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTool}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
              >
                {renderTool(false)}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* ── DESKTOP (≥1024px): fixed-height embedded panel ─────────── */}
          <div className="hidden lg:block h-[calc(100%-44px)] overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTool}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.18, ease: 'easeOut' }}
                className="h-full"
              >
                {renderTool(true)}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      {/* ── MOBILE + TABLET BOTTOM NAV (fixed) ─────────────── */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 border-t border-border bg-background flex items-center justify-around px-1 py-1 landscape:py-0.5 safe-bottom z-30">
        {allNav.slice(0, 5).map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => handleNav(id)}
            className={[
              'flex flex-col items-center gap-0.5 px-2 py-2 landscape:py-1 rounded-lg transition-colors flex-1 min-w-0',
              activeTool === id ? 'text-foreground' : 'text-muted-foreground',
            ].join(' ')}
          >
            <Icon className="w-5 h-5 landscape:w-4 landscape:h-4 shrink-0" />
            <span className="text-[10px] leading-tight truncate w-full text-center landscape:hidden">{label}</span>
          </button>
        ))}
        <button
          onClick={() => setSidebarOpen(true)}
          className="flex flex-col items-center gap-0.5 px-2 py-2 landscape:py-1 rounded-lg transition-colors text-muted-foreground flex-1 min-w-0"
        >
          <ChevronRight className="w-5 h-5 landscape:w-4 landscape:h-4 shrink-0" />
          <span className="text-[10px] leading-tight landscape:hidden">More</span>
        </button>
      </nav>
    </div>
  );
};

export default StudyWorkspace;
