'use client';

import { useEffect, useMemo, useState } from 'react';
import { BrainCircuit, Loader, Plus, Trash2, ArrowRight, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { generateFlashcards } from '@/ai/flows/generate-flashcards';
import { Progress } from '@/components/ui/progress';

import { useAuth } from '@/contexts/AuthContext';
import { useUserNotes } from '@/hooks/use-user-notes';
import { useUserFlashcardDecks } from '@/hooks/use-user-flashcard-decks';
import type { UserNote } from '@/lib/firestore/notes';
import type { UserFlashcardDeck } from '@/lib/firestore/flashcards';

function fallbackFlashcardsFromText(text: string) {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const candidates = [...lines, ...sentences].slice(0, 10);
  const cards = candidates.slice(0, 8).map((c, i) => ({
    question: `Key point ${i + 1}?`,
    answer: c,
  }));

  if (cards.length >= 5) return cards;

  const words = text
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const unique = Array.from(new Set(words)).slice(0, 8);
  const wordCards = unique.map((w) => ({
    question: `Define: ${w}`,
    answer: `In your own words, explain what “${w}” means.`,
  }));

  return [...cards, ...wordCards].slice(0, 8);
}

function FlashcardPractice({ deck, onExit }: { deck: UserFlashcardDeck; onExit: () => void }) {
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setStartTime(new Date());
    const timer = setInterval(() => {
        setElapsed((prev: number) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const hasCards = deck.cards.length > 0;
  const currentCard = hasCards ? deck.cards[cardIndex] : null;
  
  const goToNextCard = () => {
    setIsFlipped(false);
    if (cardIndex < deck.cards.length - 1) {
      setCardIndex(cardIndex + 1);
    } else {
      // End of deck
      onExit();
    }
  };

  const goToPrevCard = () => {
    setIsFlipped(false);
    if (cardIndex > 0) {
      setCardIndex(cardIndex - 1);
    }
  };

  const formatTime = (totalSeconds: number) => {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  return (
    <Card className="w-full h-full flex flex-col">
        <CardHeader>
            <div className="flex justify-between items-center">
                <CardTitle>{deck.title}</CardTitle>
                <Button variant="ghost" onClick={onExit}>Exit Practice</Button>
            </div>
            <CardDescription>
                {hasCards ? (
                  <>Card {cardIndex + 1} of {deck.cards.length} | Time: {formatTime(elapsed)}</>
                ) : (
                  <>No cards in this deck.</>
                )}
            </CardDescription>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col items-center justify-center gap-4">
            {hasCards && currentCard ? (
              <>
                <div
                    className="relative w-full max-w-lg h-64 rounded-xl border-2 bg-card shadow-lg cursor-pointer perspective-1000"
                    onClick={() => setIsFlipped(!isFlipped)}
                >
                    <div className={`w-full h-full absolute transition-transform duration-700 transform-style-3d ${isFlipped ? 'rotate-y-180' : ''}`}>
                        {/* Front */}
                        <div className="absolute w-full h-full backface-hidden flex items-center justify-center p-6 text-center">
                            <p className="text-xl font-semibold">{currentCard.question}</p>
                        </div>
                        {/* Back */}
                        <div className="absolute w-full h-full backface-hidden flex items-center justify-center p-6 text-center bg-muted rotate-y-180">
                             <p className="text-lg">{currentCard.answer}</p>
                        </div>
                    </div>
                </div>
                <div className="flex gap-4 items-center">
                    <Button variant="outline" size="icon" onClick={goToPrevCard} disabled={cardIndex === 0}><ArrowLeft/></Button>
                    <Button onClick={goToNextCard} className="px-8">
                        {cardIndex === deck.cards.length - 1 ? 'Finish' : 'Next Card'}
                        <ArrowRight className="ml-2"/>
                    </Button>
                </div>
                <Progress value={((cardIndex + 1) / deck.cards.length) * 100} className="w-full max-w-lg"/>
              </>
            ) : (
              <div className="text-center text-muted-foreground">
                This deck doesn’t have any flashcards yet.
              </div>
            )}
        </CardContent>
    </Card>
  );
}


export default function FlashcardsPage() {
  const { user } = useAuth();
  const { notes } = useUserNotes(user?.uid);
  const {
    decks,
    createDeck,
    deleteDeck: deleteDeckFromStore,
  } = useUserFlashcardDecks(user?.uid);

  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [practicingDeck, setPracticingDeck] = useState<UserFlashcardDeck | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (!selectedNoteId && notes.length > 0) {
      setSelectedNoteId(notes[0].id);
    }
  }, [notes, selectedNoteId]);

  const selectedNote: UserNote | null = useMemo(() => {
    if (!selectedNoteId) return null;
    return notes.find((n: UserNote) => n.id === selectedNoteId) ?? null;
  }, [notes, selectedNoteId]);

  const handleGenerateFlashcards = async () => {
    if (!selectedNote || !selectedNote.content) {
      toast({
        title: 'Error',
        description: 'No note content to generate flashcards from.',
        variant: 'destructive',
      });
      return;
    }

    setIsGenerating(true);
    try {
      const result = await generateFlashcards({ notes: selectedNote.content });
      await createDeck({
        title: `${selectedNote.title} - AI Deck`,
        sourceNoteId: selectedNote.id,
        cards: result.flashcards,
      });
      toast({
        title: 'Deck Created!',
        description: `Generated ${result.flashcards.length} flashcards.`,
      });
    } catch (error) {
      console.error(error);
      try {
        const flashcards = fallbackFlashcardsFromText(selectedNote.content);
        await createDeck({
          title: `${selectedNote.title} - Demo Deck`,
          sourceNoteId: selectedNote.id,
          cards: flashcards,
        });
        toast({
          title: 'Demo Deck Created',
          description: `Generated ${flashcards.length} flashcards locally.`,
        });
      } catch (e) {
        toast({
          title: 'Generation Failed',
          description: 'Could not create flashcards from this note.',
          variant: 'destructive',
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };
  
  const deleteDeck = async (deckId: string) => {
    try {
      await deleteDeckFromStore(deckId);
    } catch (error) {
      console.error(error);
      toast({
        title: 'Delete Failed',
        description: 'Could not delete this deck.',
        variant: 'destructive',
      });
    }
  };

  if (practicingDeck) {
    return <FlashcardPractice deck={practicingDeck} onExit={() => setPracticingDeck(null)} />;
  }

  return (
    <div className="grid h-[calc(100vh-8rem)] grid-cols-1 gap-6 md:grid-cols-3">
      <Card className="md:col-span-1 flex flex-col">
        <CardHeader>
          <CardTitle>My Decks</CardTitle>
          <Dialog>
             <DialogTrigger asChild>
                <Button className="w-full mt-2"><Plus className="mr-2"/> New Deck</Button>
             </DialogTrigger>
             <DialogContent>
                <DialogHeader>
                    <DialogTitle>Create Flashcards from Note</DialogTitle>
                </DialogHeader>
                <div className="flex flex-col gap-4">
                    <p>Select a note to automatically generate flashcards using AI.</p>
                      <ScrollArea className="h-48 border rounded-md">
                        <div className="p-2 space-y-1">
                        {notes.length > 0 ? (
                          notes.map((note: UserNote) => (
                              <button
                                  key={note.id}
                                  onClick={() => setSelectedNoteId(note.id)}
                                  className={`w-full text-left p-2 rounded-md text-sm ${selectedNoteId === note.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                              >
                                  {note.title}
                              </button>
                          ))
                        ) : (
                          <div className="p-2 text-sm text-muted-foreground">
                            You don’t have any notes yet. Create a note first, then generate flashcards.
                          </div>
                        )}
                        </div>
                    </ScrollArea>
                    <Button onClick={handleGenerateFlashcards} disabled={isGenerating || notes.length === 0}>
                        {isGenerating ? <Loader className="mr-2 animate-spin"/> : <BrainCircuit className="mr-2"/>}
                        Generate with AI
                    </Button>
                </div>
             </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent className="p-0 flex-1">
           <ScrollArea className="h-full">
            <div className="space-y-2 p-4 pt-0">
                {decks.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    No decks yet. Create one from a note.
                  </div>
                ) : null}
                {decks.map((deck: UserFlashcardDeck) => (
                    <div key={deck.id} className="group relative rounded-lg border p-3 hover:bg-muted/50">
                        <h3 className="font-semibold">{deck.title}</h3>
                        <p className="text-sm text-muted-foreground">{deck.cards.length} cards</p>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button size="sm" onClick={() => setPracticingDeck(deck)} disabled={deck.cards.length === 0}>Practice</Button>
                            <Button size="sm" variant="destructive" onClick={() => deleteDeck(deck.id)}>
                                <Trash2/>
                            </Button>
                        </div>
                    </div>
                ))}
            </div>
           </ScrollArea>
        </CardContent>
      </Card>

      <Card className="md:col-span-2">
        <div className="flex h-full flex-col items-center justify-center text-center p-8">
            <BrainCircuit className="h-16 w-16 text-primary" />
            <h2 className="mt-4 font-headline text-2xl font-bold">Flashcard Mastery</h2>
            <p className="mt-2 max-w-md text-muted-foreground">
                Select a deck to start practicing, or create a new one from your notes using the AI generator. Master any subject with spaced repetition.
            </p>
        </div>
      </Card>
    </div>
  );
}
