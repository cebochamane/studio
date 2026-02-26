'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  FileQuestion,
  CheckCircle2,
  XCircle,
  Clock,
  Trophy,
  Target,
  ArrowRight,
  Zap,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

gsap.registerPlugin(ScrollTrigger);

export default function MockExamsFeature() {
  const sectionRef = useRef<HTMLElement>(null);
  const questionRef = useRef<HTMLDivElement>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);

  const questions = [
    {
      question: 'What is the derivative of x² + 3x?',
      options: ['2x + 3', 'x² + 3', '2x', '3x²'],
      correct: 0,
    },
  ];

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        questionRef.current,
        { opacity: 0, rotateY: -20, x: -50 },
        {
          opacity: 1,
          rotateY: 0,
          x: 0,
          duration: 1.2,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 70%',
          },
        }
      );

      gsap.fromTo(
        '.exam-content',
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 0.8,
          stagger: 0.12,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 70%',
          },
        }
      );

      gsap.fromTo(
        '.stat-card',
        { opacity: 0, scale: 0.8, y: 30 },
        {
          opacity: 1,
          scale: 1,
          y: 0,
          duration: 0.6,
          stagger: 0.1,
          ease: 'back.out(1.7)',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 60%',
          },
        }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const handleAnswer = (index: number) => {
    if (showResult) return;
    setSelectedAnswer(index);
    setShowResult(true);

    gsap.fromTo(
      '.answer-feedback',
      { opacity: 0, scale: 0.5 },
      { opacity: 1, scale: 1, duration: 0.5, ease: 'back.out(2)' }
    );
  };

  const nextQuestion = () => {
    gsap.to(questionRef.current, {
      opacity: 0,
      x: -50,
      duration: 0.3,
      onComplete: () => {
        setSelectedAnswer(null);
        setShowResult(false);
        setCurrentQuestion((prev) => prev + 1);
        gsap.fromTo(
          questionRef.current,
          { opacity: 0, x: 50 },
          { opacity: 1, x: 0, duration: 0.3 }
        );
      },
    });
  };

  return (
    <section
      ref={sectionRef}
      className="min-h-screen py-32 px-6 bg-gradient-to-b from-background via-secondary/30 to-background relative overflow-hidden"
    >
      <div className="absolute inset-0 bg-[linear-gradient(rgba(var(--primary)/0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(var(--primary)/0.03)_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />

      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-16">
          <div className="exam-content inline-flex items-center gap-2 px-4 py-2 rounded-full bg-secondary border border-border mb-6">
            <FileQuestion className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium">Mock Exams</span>
          </div>

          <h2 className="exam-content text-5xl md:text-7xl font-bold mb-6">
            Practice Makes{' '}
            <span className="relative">
              <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
                Perfect
              </span>
              <svg className="absolute -bottom-2 left-0 w-full" viewBox="0 0 200 12" fill="none">
                <path
                  d="M2 10C50 2 150 2 198 10"
                  stroke="hsl(var(--primary))"
                  strokeWidth="3"
                  strokeLinecap="round"
                  className="animate-pulse"
                />
              </svg>
            </span>
          </h2>

          <p className="exam-content text-xl text-muted-foreground max-w-2xl mx-auto">
            AI-generated mock exams tailored to your curriculum. Track your
            progress and identify areas for improvement.
          </p>
        </div>

        <div className="grid lg:grid-cols-5 gap-8 items-start">
          <div className="lg:col-span-2 space-y-4">
            {[
              { icon: Trophy, label: 'Best Score', value: '94%', color: 'text-yellow-500' },
              { icon: Target, label: 'Accuracy', value: '87%', color: 'text-green-500' },
              { icon: Clock, label: 'Avg. Time', value: '2.3 min', color: 'text-blue-500' },
              { icon: Zap, label: 'Questions Done', value: '342', color: 'text-purple-500' },
            ].map((stat, i) => (
              <div
                key={i}
                className="stat-card p-5 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50 flex items-center gap-4 hover:bg-card/80 transition-all duration-300 group cursor-pointer"
              >
                <div
                  className={`w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center ${stat.color} group-hover:scale-110 transition-transform`}
                >
                  <stat.icon className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-2xl font-bold">{stat.value}</p>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                </div>
              </div>
            ))}

            <div className="stat-card p-5 rounded-2xl bg-card/50 backdrop-blur-sm border border-border/50">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-medium">Weekly Progress</span>
                <span className="text-sm text-primary">78%</span>
              </div>
              <Progress value={78} className="h-2" />
              <p className="text-xs text-muted-foreground mt-2">
                22 questions to weekly goal
              </p>
            </div>
          </div>

          <div
            ref={questionRef}
            className="lg:col-span-3 p-8 rounded-3xl bg-card/80 backdrop-blur-xl border border-border/50 shadow-2xl"
            style={{ perspective: '1000px' }}
          >
            <div className="flex items-center justify-between mb-6">
              <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                Calculus
              </span>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="w-4 h-4" />
                <span className="text-sm">Question {currentQuestion + 1}/10</span>
              </div>
            </div>

            <h3 className="text-2xl font-semibold mb-8">{questions[0].question}</h3>

            <div className="space-y-3 mb-8">
              {questions[0].options.map((option, i) => {
                const isCorrect = i === questions[0].correct;
                const isSelected = selectedAnswer === i;

                return (
                  <button
                    key={i}
                    onClick={() => handleAnswer(i)}
                    disabled={showResult}
                    className={`w-full p-4 rounded-xl border text-left transition-all duration-300 flex items-center justify-between group
                      ${showResult
                        ? isCorrect
                          ? 'bg-green-500/10 border-green-500/50'
                          : isSelected
                            ? 'bg-red-500/10 border-red-500/50'
                            : 'bg-muted/50 border-border/50 opacity-50'
                        : 'bg-muted/50 border-border/50 hover:bg-primary/5 hover:border-primary/30'
                      }
                    `}
                  >
                    <div className="flex items-center gap-4">
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-medium text-sm
                        ${showResult
                          ? isCorrect
                            ? 'bg-green-500/20 text-green-500'
                            : isSelected
                              ? 'bg-red-500/20 text-red-500'
                              : 'bg-muted text-muted-foreground'
                          : 'bg-primary/10 text-primary group-hover:bg-primary/20'
                        }
                      `}
                      >
                        {String.fromCharCode(65 + i)}
                      </span>
                      <span className="font-medium">{option}</span>
                    </div>

                    {showResult && (
                      <div className="answer-feedback">
                        {isCorrect ? (
                          <CheckCircle2 className="w-6 h-6 text-green-500" />
                        ) : isSelected ? (
                          <XCircle className="w-6 h-6 text-red-500" />
                        ) : null}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {showResult && (
              <div className="flex items-center justify-between">
                <div
                  className={`flex items-center gap-2 ${
                    selectedAnswer === questions[0].correct ? 'text-green-500' : 'text-red-500'
                  }`}
                >
                  {selectedAnswer === questions[0].correct ? (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      <span className="font-medium">Correct! Well done.</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-5 h-5" />
                      <span className="font-medium">Not quite. The answer is A.</span>
                    </>
                  )}
                </div>
                <Button onClick={nextQuestion} className="gap-2">
                  Next Question
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
