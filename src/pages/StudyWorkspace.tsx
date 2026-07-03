import Navbar from '@/components/Navbar';
import FocusTimer from '@/components/FocusTimer';
import DailyQuests from '@/components/DailyQuests';
import XPProgress from '@/components/XPProgress';
import StudyStreak from '@/components/StudyStreak';
import StreakHeatmap from '@/components/StreakHeatmap';
import LectureRecorder from '@/components/LectureRecorder';
import LectureList from '@/components/LectureList';
import StudyPlanner from '@/components/StudyPlanner';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { BookOpen, MessageSquareText, NotebookPen, Presentation, Podcast, ScanSearch } from 'lucide-react';

const StudyWorkspace = () => {
  const navigate = useNavigate();

  const tools = [
    { label: 'AI Chat',        description: 'Ask questions grounded in your sources.',            icon: MessageSquareText, route: '/chat'            },
    { label: 'Notes',          description: 'Capture summaries, examples, and reminders.',        icon: NotebookPen,       route: '/notes'           },
    { label: 'Sources',        description: 'Keep PDFs, transcripts, links, and uploads here.',   icon: ScanSearch,        route: '/sources'         },
    { label: 'Flashcards',     description: 'Review with spaced repetition and card templates.',  icon: BookOpen,          route: '/flashcards'      },
    { label: 'Mock Tests',     description: 'Generate practice tests from your notes.',           icon: Presentation,      route: '/mock-tests'      },
    { label: 'Podcast Hub',    description: 'Turn lectures into an educational podcast.',         icon: Podcast,           route: '/podcasts/studio' },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-6xl mx-auto px-6 py-10 space-y-8">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>
            Study Workspace
          </h1>
          <p className="text-muted-foreground" style={{ fontSize: '16px' }}>
            Everything you need for a study session in one place: focus, capture, revision, and review.
          </p>
        </motion.div>

        <Card className="p-5 border-dashed">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Need a quick overview?</p>
              <p className="text-foreground" style={{ fontSize: '18px', fontWeight: 500 }}>
                The dashboard is the light summary. Use this page for the full study workflow.
              </p>
            </div>
            <Button variant="secondary" onClick={() => navigate('/dashboard')}>
              Back to Dashboard
            </Button>
          </div>
        </Card>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <XPProgress />
            <StudyPlanner />
            <FocusTimer />
            <LectureRecorder />
            <LectureList />
          </div>

          <div className="space-y-6">
            <StudyStreak />
            <DailyQuests />
            <StreakHeatmap />
          </div>
        </section>

        <section>
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '24px', fontWeight: 500 }}>
                Study Tools
              </h2>
              <p className="text-muted-foreground">Open a focused tool when you need it. These stay part of the same study flow.</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {tools.map(({ label, description, icon: Icon, route }) => (
              <Card key={label} className="p-5 flex flex-col gap-4">
                <div className="w-11 h-11 rounded-2xl bg-secondary flex items-center justify-center">
                  <Icon className="w-5 h-5 text-foreground" />
                </div>
                <div>
                  <p className="text-foreground font-medium">{label}</p>
                  <p className="text-sm text-muted-foreground mt-1">{description}</p>
                </div>
                <Button onClick={() => navigate(route)} className="mt-auto">Open {label}</Button>
              </Card>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};

export default StudyWorkspace;
