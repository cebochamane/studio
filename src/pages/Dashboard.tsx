import Navbar from '@/components/Navbar';
import DashboardBuilder from '@/components/DashboardBuilder';
import { useAuth } from '@/contexts/AuthContext';
import { motion } from 'framer-motion';

function getTimeGreeting(name?: string): string {
  const hour = new Date().getHours();
  const first = name?.split(' ')[0];
  const suffix = first ? `, ${first}` : '';
  if (hour < 5)  return `Up late${suffix}`;
  if (hour < 12) return `Good morning${suffix}`;
  if (hour < 17) return `Good afternoon${suffix}`;
  if (hour < 21) return `Good evening${suffix}`;
  return `Good night${suffix}`;
}

const Dashboard = () => {
  const { user } = useAuth();

  return (
    <div className="h-[100dvh] flex flex-col overflow-hidden bg-background">
      <Navbar />
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 md:px-10 lg:px-14 py-6 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-foreground mb-1 text-2xl sm:text-3xl" style={{ fontFamily: "'Lora', serif", fontWeight: 500 }}>
            {getTimeGreeting(user?.name)}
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
