import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Calendar, Target, Clock, CheckCircle } from 'lucide-react';
import { deleteStudyPlan, listStudyPlans, saveStudyPlan, StudyPlan as StudyPlanRecord } from '@/features/persistence/persistenceApi';

export const StudyPlanner = () => {
  const [plans, setPlans] = useState<StudyPlanRecord[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    subject: '',
    goal: '',
    duration: 30,
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
  });

  useEffect(() => {
    const load = async () => {
      const saved = await listStudyPlans();
      setPlans(saved);
    };

    void load();
  }, []);

  const addPlan = async () => {
    if (!formData.subject.trim() || !formData.goal.trim()) return;

    const newPlan = await saveStudyPlan({
      subject: formData.subject.trim(),
      goal: formData.goal.trim(),
      duration: formData.duration,
      dueDate: formData.dueDate,
      completed: false,
      progress: 0,
    });

    setPlans(prev => [newPlan, ...prev]);
    setFormData({
      subject: '',
      goal: '',
      duration: 30,
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    });
    setShowForm(false);
  };

  const updateProgress = async (id: string, progress: number) => {
    const target = plans.find(plan => plan.id === id);
    if (!target) return;

    const updated = await saveStudyPlan({
      ...target,
      progress: Math.min(100, Math.max(0, progress)),
    });

    setPlans(prev => prev.map(plan => (plan.id === id ? updated : plan)));
  };

  const toggleComplete = async (id: string) => {
    const target = plans.find(plan => plan.id === id);
    if (!target) return;

    const updated = await saveStudyPlan({
      ...target,
      completed: !target.completed,
      progress: !target.completed ? 100 : target.progress,
    });

    setPlans(prev => prev.map(plan => (plan.id === id ? updated : plan)));
  };

  const removePlan = async (id: string) => {
    await deleteStudyPlan(id);
    setPlans(prev => prev.filter(plan => plan.id !== id));
  };

  const activePlans = plans.filter(p => !p.completed);
  const completedPlans = plans.filter(p => p.completed);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === tomorrow.toDateString()) return 'Tomorrow';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '20px', fontWeight: 500 }}>
            Study Plans
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            {activePlans.length} active · {completedPlans.length} completed
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setShowForm(!showForm)}
          className="gap-2"
        >
          <Plus className="w-4 h-4" />
          New Plan
        </Button>
      </div>

      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 p-4 bg-secondary rounded-lg border border-border space-y-3"
          >
            <Input
              placeholder="Subject (e.g., Biology, Physics)"
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              className="bg-background"
            />
            <Textarea
              placeholder="What do you want to achieve?"
              value={formData.goal}
              onChange={(e) => setFormData({ ...formData, goal: e.target.value })}
              className="bg-background min-h-20"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Duration (minutes)</label>
                <Input
                  type="number"
                  min="10"
                  max="480"
                  value={formData.duration}
                  onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) || 30 })}
                  className="bg-background"
                />
              </div>
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">Due Date</label>
                <Input
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  className="bg-background"
                />
              </div>
            </div>
            <div className="flex gap-2">
                  <Button onClick={() => void addPlan()} className="flex-1">Add Plan</Button>
              <Button variant="outline" onClick={() => setShowForm(false)} className="flex-1">Cancel</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-3">
        <AnimatePresence>
          {activePlans.length === 0 && !showForm && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-center py-8"
            >
              <Target className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-muted-foreground text-sm">No active plans. Create one to get started!</p>
            </motion.div>
          )}
          {activePlans.map((plan, idx) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ delay: idx * 0.05 }}
              className="p-4 bg-secondary rounded-lg border border-border hover:border-foreground/20 transition-colors"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="font-medium text-foreground">{plan.subject}</h3>
                    <span className="text-xs bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
                      {plan.duration} min
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">{plan.goal}</p>
                </div>
                  <button
                  onClick={() => void removePlan(plan.id)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground gap-2">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{formatDate(plan.dueDate)}</span>
                  </div>
                  <span>{plan.progress}% complete</span>
                </div>
                <div className="w-full bg-border rounded-full h-2 overflow-hidden">
                  <motion.div
                    initial={false}
                    animate={{ width: `${plan.progress}%` }}
                    transition={{ duration: 0.3 }}
                    className="h-full bg-primary"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 mt-3">
                <div className="flex-1 flex items-center gap-2">
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={plan.progress}
                    onChange={(e) => void updateProgress(plan.id, parseInt(e.target.value))}
                    className="flex-1 h-1 cursor-pointer"
                  />
                </div>
                <Button
                  size="sm"
                  variant={plan.progress === 100 ? 'default' : 'outline'}
                  onClick={() => void toggleComplete(plan.id)}
                  className="gap-1"
                >
                  <CheckCircle className="w-4 h-4" />
                  {plan.progress === 100 ? 'Done' : 'Mark'}
                </Button>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>

        {completedPlans.length > 0 && (
          <div className="mt-6 pt-6 border-t border-border">
            <h3 className="text-sm font-medium text-muted-foreground mb-3">Completed ({completedPlans.length})</h3>
            <AnimatePresence>
              {completedPlans.map((plan) => (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-sm text-muted-foreground line-through mb-2 cursor-pointer hover:text-foreground"
                  onClick={() => toggleComplete(plan.id)}
                >
                  {plan.subject} · {plan.goal}
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    </Card>
  );
};

export default StudyPlanner;
