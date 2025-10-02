'use client';

import { useState } from 'react';
import { BrainCircuit, Loader, Plus, Trash2, ArrowRight, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import { flashcardDecks, notes } from '@/lib/data';
import { generateFlashcards } from '@/ai/flows/generate-flashcards';
import { Progress } from '@/components/ui/progress';

type Note = typeof notes[0];
type Flashcard = { id: string; question: string; answer: string; };
type Deck = { id: string; title: string; cards: Flashcard[]; };

function FlashcardPractice({ deck, onExit }: { deck: Deck, onExit: () => void }) {
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    setStartTime(new Date());
    const timer = setInterval(() => {
        setElapsed(e => e + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const currentCard = deck.cards[cardIndex];
  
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
                Card {cardIndex + 1} of {deck.cards.length} | Time: {formatTime(elapsed)}
            </CardDescription>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col items-center justify-center gap-4">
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
        </CardContent>
    </Card>
  );
}


export default function FlashcardsPage() {
  const [decks, setDecks] = useState<Deck[]>(flashcardDecks);
  const [selectedNote, setSelectedNote] = useState<Note | null>(notes[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [practicingDeck, setPracticingDeck] = useState<Deck | null>(null);
  const { toast } = useToast();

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
      const newDeck: Deck = {
        id: `deck-${Date.now()}`,
        title: `${selectedNote.title} - AI Deck`,
        cards: result.flashcards.map((card, i) => ({ ...card, id: `card-${Date.now()}-${i}`})),
      };
      setDecks([newDeck, ...decks]);
      toast({
        title: 'Deck Created!',
        description: `Generated ${newDeck.cards.length} flashcards.`,
      });
    } catch (error) {
      console.error(error);
      toast({
        title: 'Generation Failed',
        description: 'Could not create flashcards from this note.',
        variant: 'destructive',
      });
    } finally {
      setIsGenerating(false);
    }
  };
  
  const deleteDeck = (deckId: string) => {
      setDecks(decks.filter(d => d.id !== deckId));
  }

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
                        {notes.map(note => (
                            <button
                                key={note.id}
                                onClick={() => setSelectedNote(note)}
                                className={`w-full text-left p-2 rounded-md text-sm ${selectedNote?.id === note.id ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                            >
                                {note.title}
                            </button>
                        ))}
                        </div>
                    </ScrollArea>
                    <Button onClick={handleGenerateFlashcards} disabled={isGenerating}>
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
                {decks.map(deck => (
                    <div key={deck.id} className="group relative rounded-lg border p-3 hover:bg-muted/50">
                        <h3 className="font-semibold">{deck.title}</h3>
                        <p className="text-sm text-muted-foreground">{deck.cards.length} cards</p>
                        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <Button size="sm" onClick={() => setPracticingDeck(deck)}>Practice</Button>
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
