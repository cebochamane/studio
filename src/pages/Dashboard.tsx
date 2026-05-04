import Navbar from '@/components/Navbar';
import FocusTimer from '@/components/FocusTimer';
import DailyQuests from '@/components/DailyQuests';
import XPProgress from '@/components/XPProgress';
import StudyStreak from '@/components/StudyStreak';
import StreakHeatmap from '@/components/StreakHeatmap';
import LectureRecorder from '@/components/LectureRecorder';
import LectureList from '@/components/LectureList';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';

const Dashboard = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-5xl mx-auto px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-foreground mb-1" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>
            Welcome back{user?.name ? `, ${user.name.split(' ')[0]}` : ''}
          </h1>
          <p className="text-muted-foreground mb-8" style={{ fontSize: '16px' }}>
            {user?.studyField ? `Studying ${user.studyField}` : 'Ready to study?'} · Let's keep the momentum going.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-6">
            <XPProgress />
            <FocusTimer />
            <LectureRecorder />
            <LectureList />
            <StreakHeatmap />
          </div>

          {/* Right column */}
          <div className="space-y-6">
            <StudyStreak />
            <DailyQuests />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
