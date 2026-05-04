import Navbar from '@/components/Navbar';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import StreakHeatmap from '@/components/StreakHeatmap';
import { motion } from 'framer-motion';
import { User } from 'lucide-react';

const Profile = () => {
  const { user } = useAuth();
  const { xp, level, streak, totalSessions } = useGame();

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-2xl mx-auto px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-10"
        >
          <div className="w-20 h-20 bg-secondary border border-border rounded-full flex items-center justify-center mx-auto mb-4">
            <User className="w-10 h-10 text-muted-foreground" />
          </div>
          <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
            {user?.name || 'Student'}
          </h1>
          <p className="text-muted-foreground" style={{ fontSize: '14px' }}>{user?.email}</p>
        </motion.div>

        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: 'Level', value: `${level.level} — ${level.title}` },
            { label: 'Total XP', value: xp.toLocaleString() },
            { label: 'Streak', value: `${streak} day${streak !== 1 ? 's' : ''}` },
          ].map(s => (
            <div key={s.label} className="bg-card border border-border rounded-2xl p-5 text-center">
              <div className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>{s.value}</div>
              <div className="text-muted-foreground mt-1" style={{ fontSize: '13px' }}>{s.label}</div>
            </div>
          ))}
        </div>

        <div className="bg-card border border-border rounded-2xl p-5 mb-8 text-center">
          <div className="text-foreground" style={{ fontSize: '14px' }}>{totalSessions} focus sessions completed</div>
        </div>

        <StreakHeatmap />
      </div>
    </div>
  );
};

export default Profile;
