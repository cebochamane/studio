import { useMemo } from 'react';
import Navbar from '@/components/Navbar';
import DashboardBuilder from '@/components/DashboardBuilder';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';

const GREETINGS = {
  lateNight: [
    'Late night grind',
    'Late night session',
    'Late night hustle',
    'Up late cooking',
    'Midnight run',
    'Night owl mode',
    'Burning the midnight oil',
  ],
  morning: [
    'Morning grind',
    'Morning run',
    'Rise and grind',
    'Morning session',
    'Early bird hustle',
    'Morning workout',
    'Morning coffee run',
  ],
  afternoon: [
    'Afternoon grind',
    'Afternoon session',
    'Midday hustle',
    'Lunch break grind',
    'Afternoon cooking session',
    'Post-lunch grind',
    'Afternoon workout',
  ],
  evening: [
    'Evening grind',
    'Evening session',
    'Evening cooking session',
    'Evening balling session',
    'Evening run',
    'Evening hustle',
    'Evening workout',
  ],
  night: [
    'Night grind',
    'Night cooking session',
    'Night balling session',
    'Night hustle',
    'Night session',
    'Night run',
    'Night workout',
    'Night shift',
  ],
};

function pickGreeting(): string {
  const hour = new Date().getHours();
  let pool: string[];
  if (hour < 5)       pool = GREETINGS.lateNight;
  else if (hour < 12) pool = GREETINGS.morning;
  else if (hour < 17) pool = GREETINGS.afternoon;
  else if (hour < 21) pool = GREETINGS.evening;
  else                pool = GREETINGS.night;
  return pool[Math.floor(Math.random() * pool.length)];
}

const Dashboard = () => {
  const { user } = useAuth();
  const greeting = useMemo(() => pickGreeting(), []);

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-background">
      <Navbar />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-10 lg:px-14 py-6 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-foreground mb-1 text-2xl sm:text-3xl" style={{ fontFamily: "'Lora', serif", fontWeight: 500 }}>
            {greeting}
          </h1>
          <p className="text-muted-foreground mb-8" style={{ fontSize: '16px' }}>
            {user?.educationLevel === 'high_school'
              ? (user.gradeLevel ? `Grade ${user.gradeLevel}${user.institutionName ? ` at ${user.institutionName}` : ''}` : 'Ready to study?')
              : (user?.studyField ? `Studying ${user.studyField}` : 'Ready to study?')}
            {' · '}Build the layout you want.
          </p>
        </motion.div>

        <DashboardBuilder />
      </div>
    </div>
  );
};

export default Dashboard;
