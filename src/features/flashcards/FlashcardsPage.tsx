import { useEffect, useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { listFlashcards, createFlashcard, reviewFlashcard, deleteFlashcard, Flashcard, getDaysSinceReview } from './flashcardsApi';
import { getAllTemplates, CardTemplate, getTemplate } from './cardTemplates';
import { awardXpEvent } from '@/features/gamification/leaderboardService';

interface GroupedCards {
  [subject: string]: Flashcard[];
}

const FlashcardsPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user } = useAuth();
  const { xp, addXP } = useGame();
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'browse' | 'create' | 'review'>('browse');
  const [template, setTemplate] = useState<CardTemplate>('blank');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [subject, setSubject] = useState('');
  const [reviewIdx, setReviewIdx] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [creating, setCreating] = useState(false);

  const grouped = useMemo(() => {
    const g: GroupedCards = {};
    cards.forEach(card => {
      const subj = card.subject || 'Unorganized';
      if (!g[subj]) g[subj] = [];
      g[subj].push(card);
    });
    return g;
  }, [cards]);

  const dueCards = useMemo(() => cards.filter(c => new Date(c.nextReviewDate) <= new Date()), [cards]);

  const stats = useMemo(
    () => ({
      total: cards.length,
      due: dueCards.length,
      avgEase: cards.length > 0 ? (cards.reduce((sum, c) => sum + c.easeFactor, 0) / cards.length).toFixed(2) : '0.00',
      avgInterval: cards.length > 0 ? Math.round(cards.reduce((sum, c) => sum + c.interval, 0) / cards.length) : 0
    }),
    [cards, dueCards]
  );

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const data = await listFlashcards(false);
      setCards(data);
      setLoading(false);
    };
    void load();
  }, []);

  const currentCard = dueCards[reviewIdx] ?? null;

  const onCreate = async () => {
    if (!front.trim() || !back.trim()) return;
    setCreating(true);
    try {
      const card = await createFlashcard({
        front: front.trim(),
        back: back.trim(),
        subject: subject.trim() || undefined
      });
      setCards(prev => [card, ...prev]);
      setFront('');
      setBack('');
      setSubject('');
      toast({ title: 'Flashcard created' });
      setTab('browse');
    } catch (error) {
      toast({ title: 'Failed to create flashcard', description: error instanceof Error ? error.message : 'Try again', variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  const onReview = async (quality: number) => {
    if (!currentCard) return;
    try {
      const updated = await reviewFlashcard(currentCard.id, quality);
      setCards(prev => prev.map(c => (c.id === updated.id ? updated : c)));
      setShowBack(false);
      if (quality >= 3 && user) {
        const res = awardXpEvent({ userId: user.id, event: { type: 'flashcard_reviewed', meta: { quality } }, hasAnyXp: xp > 0 });
        if (res.xpDelta > 0) addXP(res.xpDelta);
      }
      setReviewIdx(prev => prev + 1);
    } catch (error) {
      toast({ title: 'Failed to review card', description: error instanceof Error ? error.message : 'Try again', variant: 'destructive' });
    }
  };

  const onDelete = async (cardId: string) => {
    try {
      await deleteFlashcard(cardId);
      setCards(prev => prev.filter(c => c.id !== cardId));
      toast({ title: 'Flashcard deleted' });
    } catch (error) {
      toast({ title: 'Failed to delete flashcard', description: error instanceof Error ? error.message : 'Try again', variant: 'destructive' });
    }
  };

  const startReview = () => {
    if (dueCards.length === 0) {
      toast({ title: 'No cards due today', description: "Great job! You're all caught up." });
      return;
    }
    setReviewIdx(0);
    setShowBack(false);
    setTab('review');
  };

  return (
    <div className={embedded ? 'h-full flex flex-col' : 'bg-background'}>
      <div className={embedded ? 'flex-1 min-h-0 flex flex-col overflow-hidden px-6 py-5' : 'px-4 py-5 sm:px-6 sm:py-8 max-w-6xl sm:mx-auto'}>
        <div className="mb-4">
          <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>Flashcards</h1>
          <p className="text-muted-foreground">Spaced repetition with SM-2 algorithm for long-term retention.</p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <Card className="p-4">
            <p className="text-2xl font-bold text-foreground">{stats.total}</p>
            <p className="text-xs text-muted-foreground">Total cards</p>
          </Card>
          <Card className="p-4">
            <p className="text-2xl font-bold text-foreground">{stats.due}</p>
            <p className="text-xs text-muted-foreground">Due today</p>
          </Card>
          <Card className="p-4">
            <p className="text-2xl font-bold text-foreground">{stats.avgEase}</p>
            <p className="text-xs text-muted-foreground">Avg ease</p>
          </Card>
          <Card className="p-4">
            <p className="text-2xl font-bold text-foreground">{stats.avgInterval}d</p>
            <p className="text-xs text-muted-foreground">Avg interval</p>
          </Card>
        </div>

        <Card className={`p-5 ${embedded ? 'flex-1 flex flex-col min-h-0 overflow-hidden' : ''}`}>
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)} className={embedded ? 'flex-1 flex flex-col min-h-0' : ''}>
            <TabsList>
              <TabsTrigger value="browse">Browse</TabsTrigger>
              <TabsTrigger value="create">Create</TabsTrigger>
              <TabsTrigger value="review">Review</TabsTrigger>
            </TabsList>

            <TabsContent value="browse" className={embedded ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
              <div className="mt-4">
                {loading ? (
                  <p className="text-muted-foreground">Loading flashcards…</p>
                ) : cards.length === 0 ? (
                  <p className="text-muted-foreground">No flashcards yet. Create one to get started.</p>
                ) : (
                  <div>
                    <Button onClick={startReview} disabled={dueCards.length === 0} className="mb-6">
                      Review {dueCards.length} due cards
                    </Button>
                    {Object.entries(grouped).map(([subj, subjectCards]) => (
                      <div key={subj} className="mb-6">
                        <h3 className="text-lg font-semibold text-foreground mb-3">{subj}</h3>
                        <div className="space-y-2">
                          {subjectCards.map(card => (
                            <Card key={card.id} className="p-3 hover:bg-muted/50 transition-colors">
                              <div className="flex justify-between items-start">
                                <div className="flex-1">
                                  <p className="text-sm font-medium text-foreground">{card.front}</p>
                                  <p className="text-xs text-muted-foreground mt-1">{card.back.slice(0, 60)}</p>
                                  <div className="flex gap-2 mt-2 text-xs text-muted-foreground">
                                    <span>Reviewed: {card.reviewCount}x</span>
                                    <span>•</span>
                                    <span>Ease: {card.easeFactor.toFixed(2)}</span>
                                    <span>•</span>
                                    <span>Interval: {card.interval}d</span>
                                    <span>•</span>
                                    <span>Last: {getDaysSinceReview(card.lastReviewDate)}</span>
                                  </div>
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => onDelete(card.id)}>Delete</Button>
                              </div>
                            </Card>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </TabsContent>

            <TabsContent value="create" className={embedded ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
              <div className="mt-4 space-y-4 max-w-xl">
                <div>
                  <label className="text-sm text-muted-foreground mb-2 block">Card Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {getAllTemplates().map(t => (
                      <button
                        key={t.id}
                        onClick={() => setTemplate(t.id)}
                        className={`p-3 rounded-md border transition-colors text-left ${template === t.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted/50'}`}
                      >
                        <p className="text-lg mb-1">{t.icon}</p>
                        <p className="text-sm font-medium text-foreground">{t.name}</p>
                        <p className="text-xs text-muted-foreground">{t.description}</p>
                      </button>
                    ))}
                  </div>
                </div>
                
                <div>
                  <label className="text-sm text-muted-foreground">Subject (optional)</label>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Biology, Spanish, Calculus" />
                </div>
                
                <div>
                  <label className="text-sm text-muted-foreground">{getTemplate(template).frontLabel}</label>
                  <Input 
                    value={front} 
                    onChange={(e) => setFront(e.target.value)} 
                    placeholder={getTemplate(template).frontPlaceholder}
                  />
                </div>
                
                <div>
                  <label className="text-sm text-muted-foreground">{getTemplate(template).backLabel}</label>
                  <Textarea 
                    value={back} 
                    onChange={(e) => setBack(e.target.value)} 
                    className="min-h-[120px]" 
                    placeholder={getTemplate(template).backPlaceholder}
                  />
                </div>
                
                <Button onClick={onCreate} disabled={!front.trim() || !back.trim() || creating}>
                  {creating ? 'Creating...' : 'Create flashcard'}
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="review" className={embedded ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
              {currentCard ? (
                <div className="mt-4 max-w-2xl mx-auto">
                  <div className="mb-4 text-sm text-muted-foreground">
                    Card {reviewIdx + 1} of {dueCards.length}
                  </div>
                  <Card className="p-8 mb-6 min-h-[300px] flex flex-col justify-center items-center">
                    <p className="text-2xl font-semibold text-foreground mb-4 text-center">{currentCard.front}</p>
                    {showBack && (
                      <div className="border-t pt-6 mt-6 w-full">
                        <p className="text-lg text-foreground text-center">{currentCard.back}</p>
                      </div>
                    )}
                  </Card>
                  <div className="space-y-3">
                    {!showBack ? (
                      <Button onClick={() => setShowBack(true)} className="w-full">Show answer</Button>
                    ) : (
                      <div>
                        <p className="text-sm text-muted-foreground mb-3">How well did you know it?</p>
                        <div className="grid grid-cols-3 gap-2">
                          <Button variant="destructive" onClick={() => onReview(0)}>Again</Button>
                          <Button variant="secondary" onClick={() => onReview(2)}>Hard</Button>
                          <Button variant="secondary" onClick={() => onReview(3)}>Good</Button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-2">
                          <Button onClick={() => onReview(4)}>Easy</Button>
                          <Button onClick={() => onReview(5)}>Very Easy</Button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-4 text-center">
                  <p className="text-muted-foreground mb-4">No more cards to review!</p>
                  <Button onClick={() => setTab('browse')}>Back to browse</Button>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
};

export default FlashcardsPage;
