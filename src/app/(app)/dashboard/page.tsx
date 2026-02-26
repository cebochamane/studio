'use client';

import { Award, Check, Clock, Flame, Zap, Brain, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { FlashcardSystem } from '@/components/flashcards/FlashcardSystem';
import { useAuth } from '@/contexts/AuthContext';
import Link from 'next/link';
import { Checkbox } from '@/components/ui/checkbox';

// Mock data for build
const mockUser = {
  level: 5,
  xp: 1250,
  xpToNextLevel: 1500,
  streak: 7
};

const mockTasks = [
  { id: 1, title: "Complete Math Assignment", completed: false, dueDate: "Today" },
  { id: 2, title: "Review Physics Notes", completed: true, dueDate: "Yesterday" },
  { id: 3, title: "Practice Spanish Vocabulary", completed: false, dueDate: "Tomorrow" },
  { id: 4, title: "Submit Essay Draft", completed: false, dueDate: "In 2 days" }
];

const mockNotes = [
  { id: 1, title: "Calculus Chapter 3" },
  { id: 2, title: "Physics Lab Results" },
  { id: 3, title: "Spanish Grammar Rules" }
];

export default function DashboardPage() {
  const { user } = useAuth();
  const currentUser = user || mockUser;
  const tasks = mockTasks;
  const notes = mockNotes;
  
  const xpPercentage = ((currentUser as any).xp || 0) / ((currentUser as any).xpToNextLevel || 1) * 100;
  const completedTasks = tasks.filter(task => task.completed).length;

  return (
    <ProtectedRoute>
      <div className="grid auto-rows-max items-start gap-4 md:gap-8 lg:col-span-2">
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="font-headline">Level</CardDescription>
              <CardTitle className="text-4xl font-bold">
                <span className="flex items-center gap-2">
                  <Award className="h-8 w-8 text-primary" /> {(currentUser as any).level || 1}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-muted-foreground">
                {(currentUser as any).xp || 0} / {(currentUser as any).xpToNextLevel || 100} XP
              </div>
              <Progress value={xpPercentage} className="mt-1 h-2" />
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="font-headline">Study Streak</CardDescription>
              <CardTitle className="text-4xl font-bold">
                <span className="flex items-center gap-2">
                  <Flame className="h-8 w-8 text-primary" /> {(currentUser as any).streak || 0} days
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-muted-foreground">Keep it going!</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="font-headline">Tasks Completed</CardDescription>
              <CardTitle className="text-4xl font-bold">
                <span className="flex items-center gap-2">
                  <Check className="h-8 w-8 text-primary" /> {completedTasks} / {tasks.length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-muted-foreground">This week</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="font-headline">XP Earned</CardDescription>
              <CardTitle className="text-4xl font-bold">
                <span className="flex items-center gap-2">
                  <Zap className="h-8 w-8 text-primary" /> {((currentUser as any).xp || 0).toLocaleString()}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xs text-muted-foreground">
                +200 XP from yesterday
              </div>
            </CardContent>
          </Card>
        </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Upcoming Tasks</CardTitle>
            <CardDescription>
              Stay on top of your work.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {tasks.filter(t => !t.completed).slice(0, 4).map((task) => (
              <div key={task.id} className="flex items-center justify-between rounded-lg bg-muted/50 p-3">
                <div className="flex items-center gap-3">
                  <Checkbox id={`task-${task.id}`} checked={task.completed} />
                  <label htmlFor={`task-${task.id}`} className="font-medium">{task.title}</label>
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>{task.dueDate}</span>
                </div>
              </div>
            ))}
             <Button variant="outline" asChild>
                <Link href="/notes">View all tasks</Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent Notes</CardTitle>
            <CardDescription>
              Jump back into your studies.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3">
             {notes.slice(0, 3).map((note) => (
                <Link href="/notes" key={note.id}>
                    <div className="group flex items-center justify-between rounded-lg border bg-card p-3 transition-colors hover:bg-muted/50">
                        <p className="font-semibold">{note.title}</p>
                        <Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100">
                        <Zap className="h-4 w-4" />
                        </Button>
                    </div>
                </Link>
             ))}
              <Button variant="outline" asChild>
                <Link href="/notes">View all notes</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
    </ProtectedRoute>
  );
}
