'use client';

import { useEffect, useMemo, useState } from 'react';
import { Calendar, Plus, Trash2, CheckCircle2, Circle } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

type DemoEvent = {
  id: string;
  title: string;
  date: string; // yyyy-mm-dd
  time?: string; // hh:mm
  completed: boolean;
  createdAt: string;
};

const DEMO_SCHEDULE_STORAGE_KEY = 'uhambo.demo.schedule.v1';

function loadDemoEvents(): DemoEvent[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DEMO_SCHEDULE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DemoEvent[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveDemoEvents(events: DemoEvent[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(DEMO_SCHEDULE_STORAGE_KEY, JSON.stringify(events));
}

function ensureSeededDemoEvents(): DemoEvent[] {
  const existing = loadDemoEvents();
  if (existing.length > 0) return existing;

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const seed: DemoEvent[] = [
    {
      id: `demo-event-${now.getTime()}`,
      title: 'Math revision (30 min)',
      date: today,
      time: '18:00',
      completed: false,
      createdAt: now.toISOString(),
    },
    {
      id: `demo-event-${now.getTime() + 1}`,
      title: 'Biology test prep',
      date: today,
      time: '19:00',
      completed: false,
      createdAt: now.toISOString(),
    },
  ];

  saveDemoEvents(seed);
  return seed;
}

export default function SchedulePage() {
  const [events, setEvents] = useState<DemoEvent[]>([]);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');

  useEffect(() => {
    const seeded = ensureSeededDemoEvents();
    setEvents(seeded);

    const onStorage = (e: StorageEvent) => {
      if (e.key !== DEMO_SCHEDULE_STORAGE_KEY) return;
      setEvents(loadDemoEvents());
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const sorted = useMemo(() => {
    return events
      .slice()
      .sort((a, b) => {
        if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
        const aKey = `${a.date}T${a.time ?? '00:00'}`;
        const bKey = `${b.date}T${b.time ?? '00:00'}`;
        return aKey.localeCompare(bKey);
      });
  }, [events]);

  const addEvent = () => {
    const nextTitle = title.trim();
    if (!nextTitle) return;
    if (!date) return;

    const now = new Date();
    const next: DemoEvent = {
      id: `demo-event-${now.getTime()}-${Math.random().toString(16).slice(2)}`,
      title: nextTitle,
      date,
      time: time || undefined,
      completed: false,
      createdAt: now.toISOString(),
    };

    const updated = [next, ...events];
    setEvents(updated);
    saveDemoEvents(updated);
    setTitle('');
    setTime('');
  };

  const toggleEvent = (eventId: string) => {
    const updated = events.map((e) => (e.id === eventId ? { ...e, completed: !e.completed } : e));
    setEvents(updated);
    saveDemoEvents(updated);
  };

  const deleteEvent = (eventId: string) => {
    const updated = events.filter((e) => e.id !== eventId);
    setEvents(updated);
    saveDemoEvents(updated);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-headline text-3xl font-bold tracking-tight">Intelligent Scheduler</h1>
        <p className="mt-2 text-muted-foreground">
          Plan study sessions, deadlines and exam prep. (Demo mode: saved locally)
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-6 w-6 text-primary" />
            Add Event
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-4">
          <Input
            placeholder="Event title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="md:col-span-2"
          />
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <div className="flex gap-2">
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            <Button onClick={addEvent} disabled={!title.trim() || !date}>
              <Plus className="mr-2 h-4 w-4" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Upcoming</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {sorted.length === 0 ? (
            <div className="text-sm text-muted-foreground">No events yet.</div>
          ) : (
            sorted.map((e) => (
              <div key={e.id} className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
                <button
                  type="button"
                  className="flex flex-1 items-center gap-3 min-w-0 text-left"
                  onClick={() => toggleEvent(e.id)}
                >
                  {e.completed ? (
                    <CheckCircle2 className="h-5 w-5 text-primary" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                  <div className="min-w-0">
                    <div className={`font-medium truncate ${e.completed ? 'line-through text-muted-foreground' : ''}`}>
                      {e.title}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {e.date}{e.time ? ` • ${e.time}` : ''}
                    </div>
                  </div>
                </button>
                <Button variant="ghost" size="icon" onClick={() => deleteEvent(e.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
