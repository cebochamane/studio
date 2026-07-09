// QuizPage — take AI-generated quizzes and earn XP

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { useGame } from '@/contexts/GameContext';
import { listQuizzes, completeQuiz, GeneratedQuiz } from './quizApi';

const QuizPage = () => {
  const { addXP } = useGame();
  const [quizzes, setQuizzes] = useState<GeneratedQuiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [correct, setCorrect] = useState(0);
  const [answered, setAnswered] = useState(0);
  const [completed, setCompleted] = useState(false);

  const current = quizzes[currentIndex] || null;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await listQuizzes();
        // Only show uncompleted quizzes
        const pending = data.filter(q => !q.completed);
        setQuizzes(pending);
      } catch {
        toast({ title: 'Failed to load quizzes', variant: 'destructive' });
      }
      setLoading(false);
    };
    void load();
  }, []);

  const handleSelect = (option: string) => {
    if (showResult) return;
    setSelectedOption(option);
    setShowResult(true);
    setAnswered(a => a + 1);
    if (option === current?.correctOption) {
      setCorrect(c => c + 1);
    }
  };

  const handleNext = () => {
    setSelectedOption(null);
    setShowResult(false);
    if (currentIndex + 1 >= quizzes.length) {
      // Quiz set complete
      handleComplete();
    } else {
      setCurrentIndex(i => i + 1);
    }
  };

  const handleComplete = async () => {
    setCompleted(true);
    if (quizzes.length > 0 && answered > 0) {
      try {
        // Complete all quizzes that were answered
        for (const q of quizzes) {
          await completeQuiz(q.id, { correct, total: answered });
        }
        addXP(25);
        toast({ title: 'Quiz complete!', description: `You scored ${correct}/${answered}. +25 XP` });
      } catch {
        // Non-critical
      }
    }
  };

  const getOptionColor = (option: string) => {
    if (!showResult || !current) return 'bg-secondary hover:bg-secondary/80';
    if (option === current.correctOption) return 'bg-green-100 dark:bg-green-900/30 border-green-500';
    if (option === selectedOption && option !== current.correctOption) return 'bg-red-100 dark:bg-red-900/30 border-red-500';
    return 'bg-secondary';
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-muted rounded w-1/3" />
            <div className="h-48 bg-muted rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (quizzes.length === 0) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8">
          <h1 className="text-2xl font-bold mb-4">Quiz</h1>
          <Card className="p-8 text-center">
            <p className="text-muted-foreground">No quizzes available yet.</p>
            <p className="text-sm text-muted-foreground mt-2">
              Generate quizzes from your study material to test your knowledge.
            </p>
          </Card>
        </div>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="container mx-auto px-4 py-8">
          <h1 className="text-2xl font-bold mb-4">Quiz Complete</h1>
          <Card className="p-8 text-center">
            <p className="text-4xl font-bold text-primary mb-2">
              {correct}/{answered}
            </p>
            <p className="text-muted-foreground">
              {correct === answered ? 'Perfect score!' : correct >= answered / 2 ? 'Good effort!' : 'Keep studying to improve.'}
            </p>
            <Button className="mt-4" onClick={() => window.location.reload()}>
              Back to Quizzes
            </Button>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">Quiz</h1>
          <span className="text-sm text-muted-foreground">
            {currentIndex + 1} / {quizzes.length}
          </span>
        </div>

        {/* Progress bar */}
        <div className="h-2 bg-muted rounded-full mb-6">
          <div
            className="h-2 bg-primary rounded-full transition-all"
            style={{ width: `${((currentIndex) / quizzes.length) * 100}%` }}
          />
        </div>

        {current && (
          <Card className="p-6">
            {/* Difficulty badge */}
            {current.difficulty && (
              <span className="inline-block text-xs px-2 py-1 rounded bg-primary/10 text-primary mb-3">
                {current.difficulty}
              </span>
            )}

            {/* Topic */}
            {current.topic && (
              <span className="inline-block text-xs px-2 py-1 rounded bg-muted text-muted-foreground mb-3 ml-2">
                {current.topic}
              </span>
            )}

            <h2 className="text-lg font-semibold mb-4">{current.question}</h2>

            <div className="space-y-3">
              {(['A', 'B', 'C', 'D'] as const).map(opt => {
                const text = current[`option${opt}` as keyof GeneratedQuiz] as string;
                return (
                  <Button
                    key={opt}
                    variant="outline"
                    className={`w-full text-left justify-start h-auto py-3 px-4 ${getOptionColor(opt)}`}
                    onClick={() => handleSelect(opt)}
                    disabled={showResult}
                  >
                    <span className="font-bold mr-3">{opt}.</span>
                    <span>{text}</span>
                  </Button>
                );
              })}
            </div>

            {showResult && (
              <div className="mt-4 p-3 rounded bg-muted/50">
                <p className="text-sm">
                  <span className="font-semibold">
                    {selectedOption === current.correctOption ? '✓ Correct!' : '✗ Incorrect.'}
                  </span>
                  {' '}{current.explanation}
                </p>
              </div>
            )}

            {showResult && (
              <Button className="mt-4 w-full" onClick={handleNext}>
                {currentIndex + 1 >= quizzes.length ? 'Finish Quiz' : 'Next Question'}
              </Button>
            )}
          </Card>
        )}
      </div>
    </div>
  );
};

export default QuizPage;
