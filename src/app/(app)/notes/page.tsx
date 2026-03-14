'use client';

import { useEffect, useState } from 'react';
import { generateAudioFromNotes } from '@/ai/flows/generate-audio-from-notes';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { NotesList } from '@/components/notes/NotesList';
import { NoteEditor } from '@/components/notes/NoteEditor';
import { Loader, Speaker, FileText, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useUserNotes } from '@/hooks/use-user-notes';
import type { UserNote } from '@/lib/firestore/notes';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';

type DemoTask = {
  id: string;
  title: string;
  dueDate?: string;
  completed: boolean;
  createdAt: string;
};

const DEMO_TASKS_STORAGE_KEY = 'uhambo.demo.tasks.v1';

function loadDemoTasks(): DemoTask[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DEMO_TASKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DemoTask[];
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch {
    return [];
  }
}

function saveDemoTasks(tasks: DemoTask[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(DEMO_TASKS_STORAGE_KEY, JSON.stringify(tasks));
}

function ensureSeededDemoTasks(): DemoTask[] {
  const existing = loadDemoTasks();
  if (existing.length > 0) return existing;

  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const seed: DemoTask[] = [
    {
      id: `demo-task-${now.getTime()}`,
      title: 'Finish a Pomodoro session',
      dueDate: today,
      completed: false,
      createdAt: now.toISOString(),
    },
    {
      id: `demo-task-${now.getTime() + 1}`,
      title: 'Review demo Biology note',
      dueDate: today,
      completed: true,
      createdAt: now.toISOString(),
    },
  ];

  saveDemoTasks(seed);
  return seed;
}

export default function NotesPage() {
  const { user } = useAuth();
  const { notes, loading, error, createNote, updateNote, deleteNote } = useUserNotes(user?.uid);

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState<UserNote | null>(null);
  const [audioDataUri, setAudioDataUri] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [tasks, setTasks] = useState<DemoTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const { toast } = useToast();

  const selectedNote: UserNote | null = draftNote ?? notes.find((n) => n.id === selectedNoteId) ?? null;

  useEffect(() => {
    if (draftNote) return;
    if (selectedNoteId) return;
    if (notes.length === 0) return;
    setSelectedNoteId(notes[0].id);
  }, [draftNote, notes, selectedNoteId]);

  useEffect(() => {
    const seeded = ensureSeededDemoTasks();
    setTasks(seeded);

    const onStorage = (e: StorageEvent) => {
      if (e.key !== DEMO_TASKS_STORAGE_KEY) return;
      setTasks(loadDemoTasks());
    };

    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const addTask = () => {
    const title = newTaskTitle.trim();
    if (!title) return;

    const now = new Date();
    const next: DemoTask = {
      id: `demo-task-${now.getTime()}-${Math.random().toString(16).slice(2)}`,
      title,
      dueDate: newTaskDueDate || undefined,
      completed: false,
      createdAt: now.toISOString(),
    };

    const updated = [next, ...tasks];
    setTasks(updated);
    saveDemoTasks(updated);
    setNewTaskTitle('');
    setNewTaskDueDate('');
  };

  const toggleTask = (taskId: string) => {
    const updated = tasks.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t));
    setTasks(updated);
    saveDemoTasks(updated);
  };

  const deleteTaskLocal = (taskId: string) => {
    const updated = tasks.filter((t) => t.id !== taskId);
    setTasks(updated);
    saveDemoTasks(updated);
  };

  const handleGenerateAudio = async () => {
    if (!selectedNote || !selectedNote.content) {
      toast({
        title: 'Error',
        description: 'No note content to generate audio from.',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    setAudioDataUri(null);

    try {
      const result = await generateAudioFromNotes({ notes: selectedNote.content });
      setAudioDataUri(result.audioDataUri);
      toast({
        title: 'Success!',
        description: 'Audio generated. You can now play it.',
      });
    } catch (error) {
      console.error('Error generating audio:', error);
      setAudioDataUri(null);
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const utterance = new SpeechSynthesisUtterance(selectedNote.content.slice(0, 5000));
          window.speechSynthesis.cancel();
          window.speechSynthesis.speak(utterance);
          toast({
            title: 'Playing (Demo Mode)',
            description: 'Using your browser’s text-to-speech.',
          });
          return;
        }
      } catch (e) {
        console.error('SpeechSynthesis fallback failed:', e);
      }

      toast({
        title: 'Audio Generation Failed',
        description: 'Could not generate audio for this note. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveNote = async (note: UserNote) => {
    try {
      setAudioDataUri(null);

      const input = {
        title: note.title,
        content: note.content,
        subject: note.subject,
        grade: note.grade,
        tags: note.tags,
        isFavorite: note.isFavorite,
      };

      if (draftNote) {
        const newId = await createNote(input);
        setDraftNote(null);
        setSelectedNoteId(newId);
      } else if (note.id) {
        await updateNote(note.id, input);
        setSelectedNoteId(note.id);
      }

      toast({
        title: 'Saved',
        description: 'Your note was saved.',
      });
    } catch (e: unknown) {
      toast({
        title: 'Save Failed',
        description: 'Could not save your note. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      setAudioDataUri(null);

      if (draftNote?.id === noteId) {
        setDraftNote(null);
        return;
      }

      await deleteNote(noteId);
      setSelectedNoteId((prev) => (prev === noteId ? null : prev));

      toast({
        title: 'Deleted',
        description: 'Your note was deleted.',
      });
    } catch (e: unknown) {
      toast({
        title: 'Delete Failed',
        description: 'Could not delete your note. Please try again.',
        variant: 'destructive',
      });
    }
  };

  const handleNewNote = () => {
    const now = new Date();
    const newNote: UserNote = {
      id: `draft-${Date.now()}`,
      title: '',
      content: '',
      subject: 'General',
      grade: 10,
      tags: [],
      createdAt: now,
      updatedAt: now,
      isFavorite: false,
    };

    setDraftNote(newNote);
    setSelectedNoteId(null);
    setAudioDataUri(null);
  };

  return (
    <div className="grid h-[calc(100vh-8rem)] grid-cols-1 gap-6 md:grid-cols-3">
      <div className="md:col-span-1 h-full">
        <NotesList
          notes={notes}
          onNoteSelect={(note) => {
            setDraftNote(null);
            setSelectedNoteId(note.id);
            setAudioDataUri(null);
          }}
          onNoteEdit={(note) => {
            setDraftNote(null);
            setSelectedNoteId(note.id);
            setAudioDataUri(null);
          }}
          onNoteDelete={handleDeleteNote}
          onNewNote={handleNewNote}
        />
      </div>

      <Card className="md:col-span-2 flex flex-col">
        {selectedNote ? (
          <>
            <CardHeader>
              <CardTitle>{selectedNote.title || 'Untitled Note'}</CardTitle>
              <CardDescription>
                Edit your note, enhance it with AI, or generate audio.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-4">
              <div className="flex-1 min-h-0">
                <NoteEditor
                  note={selectedNote}
                  onSave={handleSaveNote}
                  onDelete={(id) => handleDeleteNote(id)}
                />
              </div>

              <div className="rounded-lg border p-4">
                <div className="flex items-center gap-2 mb-3">
                  <FileText className="h-4 w-4" />
                  <span className="font-medium">Audio</span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button onClick={handleGenerateAudio} disabled={isGenerating}>
                    {isGenerating ? (
                      <Loader className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Speaker className="mr-2 h-4 w-4" />
                    )}
                    Generate Audio
                  </Button>
                  {audioDataUri && (
                    <div className="flex items-center gap-2 rounded-lg bg-muted p-2">
                      <audio controls src={audioDataUri} className="max-w-full sm:max-w-xs">
                        Your browser does not support the audio element.
                      </audio>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg border p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">Tasks</span>
                    <span className="text-xs text-muted-foreground">
                      {tasks.filter((t) => t.completed).length}/{tasks.length} completed
                    </span>
                  </div>
                </div>

                <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                  <Input
                    placeholder="Add a task..."
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') addTask();
                    }}
                  />
                  <Button onClick={addTask} className="sm:w-auto" disabled={!newTaskTitle.trim()}>
                    <Plus className="mr-2 h-4 w-4" />
                    Add
                  </Button>
                </div>

                <div className="mt-2">
                  <Input
                    type="date"
                    value={newTaskDueDate}
                    onChange={(e) => setNewTaskDueDate(e.target.value)}
                  />
                </div>

                <div className="mt-4 space-y-2">
                  {tasks.length === 0 ? (
                    <div className="text-sm text-muted-foreground">No tasks yet.</div>
                  ) : (
                    tasks
                      .slice()
                      .sort((a, b) => Number(a.completed) - Number(b.completed))
                      .map((task) => (
                        <div
                          key={task.id}
                          className="flex items-center justify-between gap-3 rounded-lg bg-muted/50 p-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Checkbox
                              id={task.id}
                              checked={task.completed}
                              onCheckedChange={() => toggleTask(task.id)}
                            />
                            <label
                              htmlFor={task.id}
                              className={`font-medium truncate ${task.completed ? 'line-through text-muted-foreground' : ''}`}
                            >
                              {task.title}
                            </label>
                          </div>
                          <div className="flex items-center gap-2">
                            {task.dueDate ? (
                              <span className="text-xs text-muted-foreground">Due {task.dueDate}</span>
                            ) : null}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => deleteTaskLocal(task.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))
                  )}
                </div>
              </div>
            </CardContent>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <FileText className="h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 font-headline text-lg font-semibold">Select a note</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a note from the list, or create a new one.
            </p>
            {loading && (
              <p className="mt-3 text-sm text-muted-foreground">Loading notes...</p>
            )}
            {!loading && Boolean(error) && (
              <p className="mt-3 text-sm text-destructive">Failed to load notes.</p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
