import { useEffect, useMemo, useState } from 'react';
import Navbar from '@/components/Navbar';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { 
  listFlashcards, 
  createFlashcard, 
  reviewFlashcard, 
  deleteFlashcard, 
  getLeitnerAnalytics,
  getDueCardsByBox,
  Flashcard 
} from './flashcardsApi';
import { getAllTemplates, CardTemplate, getTemplate } from './cardTemplates';
import { awardXpEvent } from '@/features/gamification/leaderboardService';

interface LeitnerAnalytics {
  totalCards: number;
  cardsByBox: { [box: number]: number };
  dueToday: number;
  dueByBox: { [box: number]: number };
  masteryDistribution: { [level: string]: number };
  retentionRate: number;
  averageConfidence: number;
}

interface LeitnerFlashcard extends Flashcard {
  currentBox: number;
  confidenceScore: number;
  masteryLevel: 'new' | 'learning' | 'review' | 'mature';
  streak: number;
}

const LeitnerFlashcardsPage = () => {
  const { user } = useAuth();
  const { xp, addXP } = useGame();
  const [cards, setCards] = useState<LeitnerFlashcard[]>([]);
  const [dueCards, setDueCards] = useState<LeitnerFlashcard[]>([]);
  const [dueByBox, setDueByBox] = useState<{ [box: number]: LeitnerFlashcard[] }>({});
  const [analytics, setAnalytics] = useState<LeitnerAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'browse' | 'create' | 'review' | 'analytics'>('browse');
  const [template, setTemplate] = useState<CardTemplate>('blank');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [subject, setSubject] = useState('');
  const [reviewIdx, setReviewIdx] = useState(0);
  const [showBack, setShowBack] = useState(false);
  const [creating, setCreating] = useState(false);

  const currentCard = dueCards[reviewIdx] ?? null;

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [cardsData, analyticsData, dueByBoxData] = await Promise.all([
          listFlashcards(false),
          getLeitnerAnalytics(),
          getDueCardsByBox()
        ]);
        setCards(cardsData);
        setAnalytics(analyticsData);
        setDueByBox(dueByBoxData);
        
        // Flatten due cards from all boxes
        const allDueCards = Object.values(dueByBoxData).flat();
        setDueCards(allDueCards);
      } catch (error) {
        console.error('Failed to load flashcards:', error);
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const grouped = useMemo(() => {
    const g: { [subject: string]: LeitnerFlashcard[] } = {};
    cards.forEach(card => {
      const subj = card.subject || 'Unorganized';
      if (!g[subj]) g[subj] = [];
      g[subj].push(card);
    });
    return g;
  }, [cards]);

  const getBoxColor = (box: number) => {
    const colors = {
      1: 'bg-red-100 text-red-800 border-red-200',
      2: 'bg-orange-100 text-orange-800 border-orange-200',
      3: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      4: 'bg-green-100 text-green-800 border-green-200',
      5: 'bg-blue-100 text-blue-800 border-blue-200',
      6: 'bg-purple-100 text-purple-800 border-purple-200'
    };
    return colors[box as keyof typeof colors] || colors[1];
  };

  const getMasteryColor = (level: string) => {
    const colors = {
      new: 'bg-gray-100 text-gray-800',
      learning: 'bg-blue-100 text-blue-800',
      review: 'bg-green-100 text-green-800',
      mature: 'bg-purple-100 text-purple-800'
    };
    return colors[level as keyof typeof colors] || colors.new;
  };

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
      toast({ 
        title: 'Failed to create flashcard', 
        description: error instanceof Error ? error.message : 'Try again', 
        variant: 'destructive' 
      });
    } finally {
      setCreating(false);
    }
  };

  const onReview = async (confidence: number) => {
    if (!currentCard) return;
    try {
      const updated = await reviewFlashcard(currentCard.id, confidence);
      setCards(prev => prev.map(c => (c.id === updated.id ? { ...c, ...updated } : c)));
      setShowBack(false);
      
      // Award XP for correct reviews
      if (confidence >= 3 && user) {
        const res = awardXpEvent({ 
          userId: user.id, 
          event: { type: 'flashcard_reviewed', meta: { confidence, box: currentCard.currentBox } }, 
          hasAnyXp: xp > 0 
        });
        if (res.xpDelta > 0) addXP(res.xpDelta);
      }
      
      setReviewIdx(prev => prev + 1);
    } catch (error) {
      toast({ 
        title: 'Failed to review card', 
        description: error instanceof Error ? error.message : 'Try again', 
        variant: 'destructive' 
      });
    }
  };

  const onDelete = async (cardId: string) => {
    try {
      await deleteFlashcard(cardId);
      setCards(prev => prev.filter(c => c.id !== cardId));
      toast({ title: 'Flashcard deleted' });
    } catch (error) {
      toast({ 
        title: 'Failed to delete flashcard', 
        description: error instanceof Error ? error.message : 'Try again', 
        variant: 'destructive' 
      });
    }
  };

  const startReview = () => {
    if (dueCards.length === 0) {
      toast({ 
        title: 'No cards due today', 
        description: "Great job! You're all caught up." 
      });
      return;
    }
    setReviewIdx(0);
    setShowBack(false);
    setTab('review');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="max-w-6xl mx-auto px-6 py-10">
        <div className="mb-6">
          <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>
            Leitner Flashcards
          </h1>
          <p className="text-muted-foreground">
            Spaced repetition with 6-box Leitner system for optimal retention.
          </p>
        </div>

        {/* Analytics Cards */}
        {analytics && (
          <div className="grid grid-cols-4 gap-4 mb-6">
            <Card className="p-4">
              <p className="text-2xl font-bold text-foreground">{analytics.totalCards}</p>
              <p className="text-xs text-muted-foreground">Total cards</p>
            </Card>
            <Card className="p-4">
              <p className="text-2xl font-bold text-foreground">{analytics.dueToday}</p>
              <p className="text-xs text-muted-foreground">Due today</p>
            </Card>
            <Card className="p-4">
              <p className="text-2xl font-bold text-foreground">{analytics.retentionRate.toFixed(1)}%</p>
              <p className="text-xs text-muted-foreground">Retention rate</p>
            </Card>
            <Card className="p-4">
              <p className="text-2xl font-bold text-foreground">{analytics.averageConfidence.toFixed(2)}</p>
              <p className="text-xs text-muted-foreground">Avg confidence</p>
            </Card>
          </div>
        )}

        <Card className="p-5">
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
            <TabsList>
              <TabsTrigger value="browse">Browse</TabsTrigger>
              <TabsTrigger value="create">Create</TabsTrigger>
              <TabsTrigger value="review">Review ({dueCards.length})</TabsTrigger>
              <TabsTrigger value="analytics">Analytics</TabsTrigger>
            </TabsList>

            <TabsContent value="browse">
              <div className="mt-4">
                {cards.length === 0 ? (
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
                                  <div className="flex gap-2 mt-2">
                                    <Badge className={getBoxColor(card.currentBox)}>
                                      Box {card.currentBox}
                                    </Badge>
                                    <Badge className={getMasteryColor(card.masteryLevel)}>
                                      {card.masteryLevel}
                                    </Badge>
                                    <Badge variant="outline">
                                      Streak: {card.streak}
                                    </Badge>
                                  </div>
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => onDelete(card.id)}>
                                  Delete
                                </Button>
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

            <TabsContent value="create">
              <div className="mt-4 space-y-4 max-w-xl">
                <div>
                  <label className="text-sm text-muted-foreground mb-2 block">Card Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {getAllTemplates().map(t => (
                      <button
                        key={t.id}
                        onClick={() => setTemplate(t.id)}
                        className={`p-3 rounded-md border transition-colors text-left ${
                          template === t.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-muted/50'
                        }`}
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

            <TabsContent value="review">
              {currentCard ? (
                <div className="mt-4 max-w-2xl mx-auto">
                  <div className="mb-4 text-sm text-muted-foreground">
                    Card {reviewIdx + 1} of {dueCards.length}
                  </div>
                  
                  {/* Box visualization */}
                  <div className="flex justify-center gap-2 mb-6">
                    {[1, 2, 3, 4, 5, 6].map(box => (
                      <div
                        key={box}
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                          box <= currentCard.currentBox 
                            ? 'bg-blue-500 text-white' 
                            : 'bg-gray-200 text-gray-500'
                        }`}
                      >
                        {box}
                      </div>
                    ))}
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
                        <div className="grid grid-cols-4 gap-2">
                          <Button variant="destructive" onClick={() => onReview(1)}>Again</Button>
                          <Button variant="secondary" onClick={() => onReview(2)}>Hard</Button>
                          <Button variant="secondary" onClick={() => onReview(3)}>Good</Button>
                          <Button variant="default" onClick={() => onReview(4)}>Easy</Button>
                        </div>
                        <div className="grid grid-cols-1 gap-2 mt-2">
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

            <TabsContent value="analytics">
              {analytics && (
                <div className="mt-4 space-y-6">
                  {/* Box Distribution */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Cards by Box</h3>
                    <div className="grid grid-cols-6 gap-4">
                      {[1, 2, 3, 4, 5, 6].map(box => (
                        <Card key={box} className="p-4 text-center">
                          <div className={`w-12 h-12 rounded-full mx-auto mb-2 flex items-center justify-center font-bold ${
                            box <= 3 ? 'bg-red-500 text-white' : 
                            box <= 5 ? 'bg-blue-500 text-white' : 
                            'bg-purple-500 text-white'
                          }`}>
                            {box}
                          </div>
                          <p className="text-2xl font-bold">{analytics.cardsByBox[box] || 0}</p>
                          <p className="text-xs text-muted-foreground">cards</p>
                        </Card>
                      ))}
                    </div>
                  </div>

                  {/* Mastery Distribution */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Mastery Levels</h3>
                    <div className="grid grid-cols-4 gap-4">
                      {Object.entries(analytics.masteryDistribution).map(([level, count]) => (
                        <Card key={level} className="p-4 text-center">
                          <Badge className={getMasteryColor(level)} variant="secondary">
                            {level}
                          </Badge>
                          <p className="text-2xl font-bold mt-2">{count}</p>
                          <p className="text-xs text-muted-foreground">cards</p>
                        </Card>
                      ))}
                    </div>
                  </div>

                  {/* Retention Rate */}
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Retention Rate</h3>
                    <Card className="p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">Overall Retention</span>
                        <span className="text-2xl font-bold">{analytics.retentionRate.toFixed(1)}%</span>
                      </div>
                      <Progress value={analytics.retentionRate} className="mt-2" />
                    </Card>
                  </div>
                </div>
              )}
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
};

export default LeitnerFlashcardsPage;
