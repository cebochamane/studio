'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Play, Pause, RefreshCw, Coffee, Brain } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

type TimerMode = 'work' | 'break';

export default function PomodoroPage() {
  const [workMinutes, setWorkMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [minutes, setMinutes] = useState(workMinutes);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<TimerMode>('work');
  const { toast } = useToast();

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isActive) {
      interval = setInterval(() => {
        if (seconds > 0) {
          setSeconds((s) => s - 1);
        } else if (minutes > 0) {
          setMinutes((m) => m - 1);
          setSeconds(59);
        } else {
          // Timer finished
          const newMode: TimerMode = mode === 'work' ? 'break' : 'work';
          const newMinutes = newMode === 'work' ? workMinutes : breakMinutes;
          
          setMode(newMode);
          setMinutes(newMinutes);
          setSeconds(0);
          setIsActive(false);

          toast({
            title: newMode === 'work' ? "Break's Over!" : "Time for a break!",
            description: newMode === 'work' ? "Time to get back to work." : "Great work! Time to relax.",
          });
          // Simple audio notification
          new Audio('/notification.mp3').play().catch(e => console.error("Error playing audio", e));
        }
      }, 1000);
    } else if (!isActive && seconds !== 0) {
      if (interval) clearInterval(interval);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isActive, seconds, minutes, mode, workMinutes, breakMinutes, toast]);
  
  const toggleTimer = () => setIsActive(!isActive);

  const resetTimer = () => {
    setIsActive(false);
    setMode('work');
    setMinutes(workMinutes);
    setSeconds(0);
  };
  
  const totalSeconds = (mode === 'work' ? workMinutes : breakMinutes) * 60;
  const elapsedSeconds = minutes * 60 + seconds;
  const progress = ((totalSeconds - elapsedSeconds) / totalSeconds) * 100;

  return (
    <div className="flex justify-center items-start pt-10">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="font-headline text-3xl">Pomodoro Timer</CardTitle>
          <CardDescription>Focus on your work, one session at a time.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-6">
          <div className="flex items-center gap-2 rounded-full bg-muted p-1">
            <Button variant={mode === 'work' ? 'default' : 'ghost'} onClick={() => { setMode('work'); setMinutes(workMinutes); setSeconds(0); setIsActive(false); }} className="rounded-full gap-2"><Brain/> Work</Button>
            <Button variant={mode === 'break' ? 'default' : 'ghost'} onClick={() => { setMode('break'); setMinutes(breakMinutes); setSeconds(0); setIsActive(false); }} className="rounded-full gap-2"><Coffee/> Break</Button>
          </div>
          <div className="relative h-64 w-64">
            <div className="absolute inset-0 flex items-center justify-center">
                <p className="font-mono text-7xl font-bold tabular-nums">
                    {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
                </p>
            </div>
          </div>
          <Progress value={progress} className="h-2 w-full" />
          <div className="flex w-full justify-center gap-4">
            <Button size="lg" onClick={toggleTimer} className="w-32">
              {isActive ? <Pause className="mr-2" /> : <Play className="mr-2" />}
              {isActive ? 'Pause' : 'Start'}
            </Button>
            <Button size="lg" variant="outline" onClick={resetTimer}>
              <RefreshCw className="mr-2" />
              Reset
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
