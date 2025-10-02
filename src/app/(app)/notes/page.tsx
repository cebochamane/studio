'use client';

import { useState } from 'react';
import { generateAudioFromNotes } from '@/ai/flows/generate-audio-from-notes';
import { useToast } from '@/hooks/use-toast';
import { notes } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Loader, Play, Speaker, FileText } from 'lucide-react';

type Note = typeof notes[0];

export default function NotesPage() {
  const [selectedNote, setSelectedNote] = useState<Note | null>(notes[0] || null);
  const [audioDataUri, setAudioDataUri] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const { toast } = useToast();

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
      toast({
        title: 'Audio Generation Failed',
        description: 'Could not generate audio for this note. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };
  
  const handleNoteChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    if (selectedNote) {
      setSelectedNote({ ...selectedNote, content: e.target.value });
      setAudioDataUri(null);
    }
  }

  return (
    <div className="grid h-[calc(100vh-8rem)] grid-cols-1 gap-6 md:grid-cols-3">
      <Card className="md:col-span-1 flex flex-col">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText />
            All Notes
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 p-0">
          <ScrollArea className="h-full">
            <div className="flex flex-col gap-2 p-4 pt-0">
              {notes.map((note) => (
                <button
                  key={note.id}
                  onClick={() => {
                    setSelectedNote(note);
                    setAudioDataUri(null);
                  }}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    selectedNote?.id === note.id
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted/50'
                  }`}
                >
                  <p className="font-semibold">{note.title}</p>
                </button>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
      <Card className="md:col-span-2 flex flex-col">
        {selectedNote ? (
          <>
            <CardHeader>
              <CardTitle>{selectedNote.title}</CardTitle>
              <CardDescription>
                Edit your note and use AI to generate audio.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-4">
              <Textarea
                value={selectedNote.content}
                onChange={handleNoteChange}
                className="flex-1 font-code text-base"
                placeholder="Start writing your brilliant notes here..."
              />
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
            </CardContent>
          </>
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-center">
            <FileText className="h-12 w-12 text-muted-foreground" />
            <h3 className="mt-4 font-headline text-lg font-semibold">
              Select a note
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose a note from the list to view or edit its content.
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
