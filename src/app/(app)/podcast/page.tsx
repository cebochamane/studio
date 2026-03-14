'use client';

import { useEffect, useState } from 'react';
import { generatePodcastFromNotes, GeneratePodcastFromNotesInput } from '@/ai/flows/generate-podcast-from-notes';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Loader, Podcast, FileText } from 'lucide-react'; 
import { NotesList } from '@/components/notes/NotesList';
import { NoteEditor } from '@/components/notes/NoteEditor';
import { useAuth } from '@/contexts/AuthContext';
import { useUserNotes } from '@/hooks/use-user-notes';
import type { UserNote } from '@/lib/firestore/notes';

export default function PodcastPage() {
  const { user } = useAuth();
  const { notes, loading, error, createNote, updateNote, deleteNote } = useUserNotes(user?.uid);

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState<UserNote | null>(null);
  const [audioDataUri, setAudioDataUri] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

  const selectedNote: UserNote | null = draftNote ?? notes.find((n) => n.id === selectedNoteId) ?? null;

  useEffect(() => {
    if (draftNote) return;
    if (selectedNoteId) return;
    if (notes.length === 0) return;
    setSelectedNoteId(notes[0].id);
  }, [draftNote, notes, selectedNoteId]);

  const handleGeneratePodcast = async () => {
    if (!selectedNote || !selectedNote.content) {
      toast({
        title: 'Error',
        description: 'No note content to generate a podcast from.',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    setAudioDataUri(null);

    try {
      const input: GeneratePodcastFromNotesInput = { notes: selectedNote.content };
      const result = await generatePodcastFromNotes(input);
      setAudioDataUri(result.audioDataUri);
      toast({
        title: 'Success!',
        description: 'Podcast generated. You can now play it.',
      });
    } catch (error) {
      console.error('Error generating podcast:', error);
      setAudioDataUri(null);
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          const text = `Here is a short podcast version of your notes. ${selectedNote.content}`.slice(0, 5000);
          const utterance = new SpeechSynthesisUtterance(text);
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
        title: 'Podcast Generation Failed',
        description: 'Could not generate podcast for this note. Please try again.',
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
              <CardTitle>AI Podcast Creator</CardTitle>
              <CardDescription>
                Turn your notes into a conversational podcast.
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
                  <span className="font-medium">Podcast</span>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <Button onClick={handleGeneratePodcast} disabled={isGenerating}>
                    {isGenerating ? (
                      <Loader className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Podcast className="mr-2 h-4 w-4" />
                    )}
                    Generate Podcast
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
            </CardContent>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <FileText className="h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 font-headline text-lg font-semibold">
              Select a note
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a note from the list to turn into a podcast.
            </p>
            {loading && (
              <p className="mt-3 text-sm text-muted-foreground">Loading notes...</p>
            )}
            {!loading && error && (
              <p className="mt-3 text-sm text-destructive">Failed to load notes.</p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
