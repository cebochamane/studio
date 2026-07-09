import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { GraduationCap, School } from 'lucide-react';

const sixYearFields = ['medicine', 'mbchb', 'medical', 'mb chb'];

const getYearOptions = (studyField: string) => {
  const normalized = studyField.trim().toLowerCase();
  const isSixYear = sixYearFields.some(f => normalized.includes(f));
  const years = isSixYear
    ? ['1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', '6th Year', 'Postgraduate']
    : ['1st Year', '2nd Year', '3rd Year', '4th Year', 'Postgraduate'];
  return years;
};

const challengeOptionsHighSchool = ['Procrastination', 'Understanding class content', 'Exam preparation', 'Time management', 'Note taking'];
const challengeOptionsUniversity = ['Procrastination', 'Understanding lectures', 'Exam preparation', 'Time management', 'Note taking'];

type EducationLevel = '' | 'high_school' | 'university';

interface OnboardingAnswers {
  educationLevel: EducationLevel;
  // University path
  studyField: string;
  studyYear: string;
  // High school path
  gradeLevel: string;
  schoolName: string;
  // Shared
  studyChallenge: string;
}

const Onboarding = () => {
  const [step, setStep] = useState(0);
  const { completeOnboarding, user } = useAuth();
  const navigate = useNavigate();

  // University email users (.ac.za) are implicitly university students — skip the level question
  const isUniversityEmail = !!user?.email && (
    user.email.split('@')[1]?.endsWith('.ac.za') || user.email.split('@')[1]?.endsWith('.co.za')
  );

  const [answers, setAnswers] = useState<OnboardingAnswers>({
    educationLevel: isUniversityEmail ? 'university' : '',
    studyField: '',
    studyYear: '',
    gradeLevel: '',
    schoolName: '',
    studyChallenge: '',
  });

  const isHighSchool = answers.educationLevel === 'high_school';
  const isUniversity = answers.educationLevel === 'university';

  // Steps differ based on education level
  const getSteps = () => {
    if (!answers.educationLevel) {
      return [{ type: 'level_select' as const }];
    }
    if (isHighSchool) {
      return [
        { type: 'level_select' as const },
        { type: 'grade_select' as const },
        { type: 'school_input' as const },
        { type: 'challenge_select' as const },
      ];
    }
    // University email users skip the level selection screen
    if (isUniversityEmail) {
      return [
        { type: 'field_input' as const },
        { type: 'year_select' as const },
        { type: 'challenge_select' as const },
      ];
    }
    return [
      { type: 'level_select' as const },
      { type: 'field_input' as const },
      { type: 'year_select' as const },
      { type: 'challenge_select' as const },
    ];
  };

  const steps = getSteps();
  const currentStep = steps[step];
  const totalSteps = steps.length;

  const canProceed = () => {
    switch (currentStep?.type) {
      case 'level_select': return !!answers.educationLevel;
      case 'grade_select': return !!answers.gradeLevel;
      case 'school_input': return !!answers.schoolName.trim();
      case 'field_input': return !!answers.studyField.trim();
      case 'year_select': return !!answers.studyYear;
      case 'challenge_select': return !!answers.studyChallenge;
      default: return false;
    }
  };

  const handleNext = () => {
    if (step < totalSteps - 1) {
      setStep(step + 1);
    } else {
      // Final step — complete onboarding
      if (isHighSchool) {
        completeOnboarding({
          educationLevel: 'high_school',
          gradeLevel: Number(answers.gradeLevel),
          institutionName: answers.schoolName,
          studyChallenge: answers.studyChallenge,
        });
      } else {
        completeOnboarding({
          educationLevel: 'university',
          studyField: answers.studyField,
          studyYear: answers.studyYear,
          studyChallenge: answers.studyChallenge,
        });
      }
      navigate('/dashboard');
    }
  };

  const handleLevelSelect = (level: EducationLevel) => {
    setAnswers({ ...answers, educationLevel: level });
    // Auto-advance after selecting level
    setTimeout(() => setStep(1), 200);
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
            {/* Step 0: Education Level Selection */}
            {currentStep?.type === 'level_select' && (
              <>
                <h1 className="text-foreground mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
                  Where are you in your education?
                </h1>
                <div className="space-y-3">
                  <button
                    onClick={() => handleLevelSelect('high_school')}
                    className={`w-full text-left px-5 py-4 rounded-xl border transition-colors flex items-center gap-4 ${
                      answers.educationLevel === 'high_school'
                        ? 'border-foreground bg-secondary text-foreground'
                        : 'border-border text-muted-foreground hover:border-foreground/30'
                    }`}
                  >
                    <School className="w-6 h-6 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-foreground">High School</p>
                      <p className="text-sm text-muted-foreground">Grade 8 to 12</p>
                    </div>
                  </button>
                  <button
                    onClick={() => handleLevelSelect('university')}
                    className={`w-full text-left px-5 py-4 rounded-xl border transition-colors flex items-center gap-4 ${
                      answers.educationLevel === 'university'
                        ? 'border-foreground bg-secondary text-foreground'
                        : 'border-border text-muted-foreground hover:border-foreground/30'
                    }`}
                  >
                    <GraduationCap className="w-6 h-6 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-foreground">University</p>
                      <p className="text-sm text-muted-foreground">Undergraduate or postgraduate</p>
                    </div>
                  </button>
                </div>
              </>
            )}

            {/* High School: Grade Level */}
            {currentStep?.type === 'grade_select' && (
              <>
                <h1 className="text-foreground mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
                  What grade are you in?
                </h1>
                <div className="space-y-3">
                  {['8', '9', '10', '11', '12'].map(g => (
                    <button
                      key={g}
                      onClick={() => setAnswers({ ...answers, gradeLevel: g })}
                      className={`w-full text-left px-5 py-4 rounded-xl border transition-colors ${
                        answers.gradeLevel === g
                          ? 'border-foreground bg-secondary text-foreground'
                          : 'border-border text-muted-foreground hover:border-foreground/30'
                      }`}
                    >
                      Grade {g}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* High School: School Name */}
            {currentStep?.type === 'school_input' && (
              <>
                <h1 className="text-foreground mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
                  What school do you attend?
                </h1>
                <input
                  type="text"
                  placeholder="e.g. Bishops Diocesan College, Parktown Boys..."
                  value={answers.schoolName}
                  onChange={e => setAnswers({ ...answers, schoolName: e.target.value })}
                  onKeyDown={e => { if (e.key === 'Enter' && answers.schoolName.trim()) handleNext(); }}
                  className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                  autoFocus
                />
              </>
            )}

            {/* University: Field of Study */}
            {currentStep?.type === 'field_input' && (
              <>
                <h1 className="text-foreground mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
                  What are you studying?
                </h1>
                <input
                  type="text"
                  placeholder="e.g. Computer Science, Medicine, Law..."
                  value={answers.studyField}
                  onChange={e => setAnswers({ ...answers, studyField: e.target.value })}
                  onKeyDown={e => { if (e.key === 'Enter' && answers.studyField.trim()) handleNext(); }}
                  className="w-full border border-border rounded-xl px-4 py-3 bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-foreground"
                  autoFocus
                />
              </>
            )}

            {/* University: Year */}
            {currentStep?.type === 'year_select' && (
              <>
                <h1 className="text-foreground mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
                  What year are you in?
                </h1>
                <div className="space-y-3">
                  {getYearOptions(answers.studyField).map(opt => (
                    <button
                      key={opt}
                      onClick={() => setAnswers({ ...answers, studyYear: opt })}
                      className={`w-full text-left px-5 py-4 rounded-xl border transition-colors ${
                        answers.studyYear === opt
                          ? 'border-foreground bg-secondary text-foreground'
                          : 'border-border text-muted-foreground hover:border-foreground/30'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* Shared: Study Challenge */}
            {currentStep?.type === 'challenge_select' && (
              <>
                <h1 className="text-foreground mb-8" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>
                  What is your biggest study challenge?
                </h1>
                <div className="space-y-3">
                  {(isHighSchool ? challengeOptionsHighSchool : challengeOptionsUniversity).map(opt => (
                    <button
                      key={opt}
                      onClick={() => setAnswers({ ...answers, studyChallenge: opt })}
                      className={`w-full text-left px-5 py-4 rounded-xl border transition-colors ${
                        answers.studyChallenge === opt
                          ? 'border-foreground bg-secondary text-foreground'
                          : 'border-border text-muted-foreground hover:border-foreground/30'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </>
            )}
          </motion.div>
        </AnimatePresence>

        {currentStep?.type !== 'level_select' && (
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleNext}
            disabled={!canProceed()}
            className="mt-8 w-full bg-primary text-primary-foreground py-3 rounded-full hover:opacity-80 transition-opacity disabled:opacity-40"
            style={{ fontWeight: 500 }}
          >
            {step < totalSteps - 1 ? 'Continue' : 'Start studying'}
          </motion.button>
        )}
      </div>
    </div>
  );
};

export default Onboarding;
