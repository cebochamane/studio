'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Play, Pause, RotateCcw, Clock } from 'lucide-react';

gsap.registerPlugin(ScrollTrigger);

export default function PomodoroFeature() {
  const sectionRef = useRef<HTMLElement>(null);
  const timerRef = useRef<HTMLDivElement>(null);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isBreak, setIsBreak] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(timerRef.current, 
        { scale: 0.8, opacity: 0 },
        { scale: 1, opacity: 1, duration: 1, ease: 'power3.out' }
      );

      gsap.fromTo('.pomodoro-feature-card',
        { y: 50, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.8, stagger: 0.2, ease: 'power2.out' }
      );
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRunning && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(time => time - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      setIsRunning(false);
      if (!isBreak) {
        setIsBreak(true);
        setTimeLeft(5 * 60);
      } else {
        setIsBreak(false);
        setTimeLeft(25 * 60);
      }
    }
    return () => clearInterval(interval);
  }, [isRunning, timeLeft, isBreak]);

  useEffect(() => {
    const totalTime = isBreak ? 5 * 60 : 25 * 60;
    const progress = ((totalTime - timeLeft) / totalTime) * 100;
    if (progressRef.current) {
      gsap.to(progressRef.current, {
        width: `${progress}%`,
        duration: 0.3,
        ease: 'power2.out'
      });
    }
  }, [timeLeft, isBreak]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleReset = () => {
    setIsRunning(false);
    setIsBreak(false);
    setTimeLeft(25 * 60);
  };

  return (
    <section ref={sectionRef} className="py-20 px-6 bg-gradient-to-br from-primary/5 to-secondary/5">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            Pomodoro Timer
          </h2>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            Stay focused and productive with our intelligent Pomodoro timer. Track your study sessions and break times.
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div ref={timerRef} className="relative">
            <div className="relative w-64 h-64 mx-auto mb-8">
              <svg className="w-full h-full transform -rotate-90">
                <circle
                  cx="128"
                  cy="128"
                  r="120"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  className="text-muted/20"
                />
                <circle
                  cx="128"
                  cy="128"
                  r="120"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="none"
                  strokeDasharray={`${2 * Math.PI * 120}`}
                  strokeDashoffset={`${2 * Math.PI * 120 * (1 - (isBreak ? (5 * 60 - timeLeft) / (5 * 60) : (25 * 60 - timeLeft) / (25 * 60)))}`}
                  className="text-primary transition-all duration-300"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <Clock className="w-8 h-8 text-primary mb-2" />
                <div className="text-3xl font-bold">{formatTime(timeLeft)}</div>
                <div className="text-sm text-muted-foreground">
                  {isBreak ? 'Break Time' : 'Focus Time'}
                </div>
              </div>
            </div>

            <div className="flex justify-center gap-4">
              <button
                onClick={() => setIsRunning(!isRunning)}
                className="px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-2"
              >
                {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {isRunning ? 'Pause' : 'Start'}
              </button>
              <button
                onClick={handleReset}
                className="px-6 py-3 bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/90 transition-colors flex items-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Reset
              </button>
            </div>
          </div>

          <div className="space-y-6">
            <div className="pomodoro-feature-card bg-card rounded-xl p-6 border shadow-lg">
              <h3 className="text-xl font-semibold mb-3">Focus Sessions</h3>
              <p className="text-muted-foreground mb-4">
                Work in focused 25-minute intervals to maximize productivity and maintain concentration.
              </p>
              <div className="flex items-center gap-2 text-sm text-primary">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                25 minutes of focused work
              </div>
            </div>

            <div className="pomodoro-feature-card bg-card rounded-xl p-6 border shadow-lg">
              <h3 className="text-xl font-semibold mb-3">Smart Breaks</h3>
              <p className="text-muted-foreground mb-4">
                Take 5-minute breaks between sessions to recharge and maintain mental clarity.
              </p>
              <div className="flex items-center gap-2 text-sm text-secondary">
                <div className="w-2 h-2 bg-secondary rounded-full"></div>
                5 minutes of rest
              </div>
            </div>

            <div className="pomodoro-feature-card bg-card rounded-xl p-6 border shadow-lg">
              <h3 className="text-xl font-semibold mb-3">Progress Tracking</h3>
              <p className="text-muted-foreground mb-4">
                Visual progress indicator shows your session completion in real-time.
              </p>
              <div className="w-full bg-muted rounded-full h-2">
                <div ref={progressRef} className="bg-primary h-2 rounded-full transition-all duration-300" style={{ width: '0%' }}></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
