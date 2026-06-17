import Navbar from '@/components/Navbar';
import DashboardBuilder from '@/components/DashboardBuilder';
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
