import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';

const sixYearFields = ['medicine', 'mbchb', 'medical', 'mb chb'];

const getYearOptions = (studyField: string) => {
  const normalized = studyField.trim().toLowerCase();
  const isSixYear = sixYearFields.some(f => normalized.includes(f));
  const years = isSixYear
    ? ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', '6th Year', 'Postgraduate']
    : ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'];
  return years;
};

const steps = [
  { question: 'What are you studying?', placeholder: 'e.g. Computer Science, Medicine, Law...' },
  { question: 'What year are you in?', options: [] as string[] },
  {
    question: 'What is your biggest study challenge?',
    options: ['Procrastination', 'Understanding lectures', 'Exam preparation', 'Time management', 'Note taking'],
  },
];

const Onboarding = () => {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<string[]>(['', '', '']);
  const { completeOnboarding } = useAuth();
  const navigate = useNavigate();

  const current = {
    ...steps[step],
    options: step === 1 ? getYearOptions(answers[0]) : steps[step].options && steps[step].options.length > 0 ? steps[step].options : undefined,
  };

  const handleSelect = (value: string) => {
    const updated = [...answers];
    updated[step] = value;
    setAnswers(updated);
  };

  const handleNext = () => {
    if (step < 2) {
      setStep(step + 1);
    } else {
      completeOnboarding({
        studyField: answers[0],
        studyYear: answers[1],
        studyChallenge: answers[2],
      });
      navigate('/dashboard');
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        {/* Progress */}
        <div className="flex gap-2 mb-12">
          {steps.map((_, i) => (
            <div key={i} className={`flex-1 h-1 rounded-full ${i <= step ? 'bg-foreground' : 'bg-border'} transition-colors`} />
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.3 }}
          >
            <h1 className="text-foreground mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
              {current.question}
            </h1>

            {current.options ? (
              <div className="space-y-3">
                {current.options.map(opt => (
                  <button
                    key={opt}
                    onClick={() => handleSelect(opt)}
                    className={`w-full text-left px-5 py-4 rounded-xl border transition-colors ${
                      answers[step] === opt
                        ? 'border-foreground bg-secondary text-foreground'
                        : 'border-border text-muted-foreground hover:border-foreground/30'
                    }`}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <input
                type="text"
                placeholder={current.placeholder}
                value={answers[step]}
                onChange={e => handleSelect(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && answers[step]) handleNext(); }}
                className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
              />
            )}
          </motion.div>
        </AnimatePresence>

        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleNext}
          disabled={!answers[step]}
          className="mt-8 w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity disabled:opacity-40"
          style={{ fontWeight: 500 }}
        >
          {step < 2 ? 'Continue' : 'Start studying'}
        </motion.button>
      </div>
    </div>
  );
};

export default Onboarding;
