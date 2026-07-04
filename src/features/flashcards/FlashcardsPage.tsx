import { useEffect, useMemo, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { listSources, StudySource } from '@/features/sources/sourcesApi';
import {
  listFlashcards,
  createFlashcard,
  reviewFlashcard,
  deleteFlashcard,
  autoGenerateFlashcards,
  Flashcard,
  FlashcardDifficulty,
  DIFFICULTY_CONFIG,
  getDaysSinceReview,
} from './flashcardsApi';
import { getAllTemplates, CardTemplate, getTemplate } from './cardTemplates';
import { awardXpEvent } from '@/features/gamification/leaderboardService';
import { popEvents } from '@/lib/popEvents';

// ── Difficulty order ──────────────────────────────────────────────────────────

const DIFFICULTIES: FlashcardDifficulty[] = [
  'semi-pro', 'professional', 'world-class', 'legendary', 'ultimate',
];

// ── Grouped cards type ────────────────────────────────────────────────────────

interface GroupedCards { [subject: string]: Flashcard[] }

// ── Main page ─────────────────────────────────────────────────────────────────

const FlashcardsPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user } = useAuth();
  const { xp, addXP } = useGame();

  // ── Data state
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [sources, setSources] = useState<StudySource[]>([]);
  const [loading, setLoading] = useState(true);

  // ── Tab / view state
  const [tab, setTab] = useState<'generate' | 'browse' | 'create' | 'review'>('generate');

  // ── Generate state
  const [selectedSourceId, setSelectedSourceId] = useState('');
  const [difficulty, setDifficulty] = useState<FlashcardDifficulty>('professional');
  const [generating, setGenerating] = useState(false);

  // ── Manual create state
  const [template, setTemplate] = useState<CardTemplate>('blank');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [subject, setSubject] = useState('');
  const [creating, setCreating] = useState(false);

  // ── Review state
  const [reviewIdx, setReviewIdx] = useState(0);
  const [showBack, setShowBack] = useState(false);

  // ── Derived
  const grouped = useMemo(() => {
    const g: GroupedCards = {};
    cards.forEach(card => {
      const subj = card.subject || 'Unorganized';
      if (!g[subj]) g[subj] = [];
      g[subj].push(card);
    });
    return g;
  }, [cards]);

  const dueCards = useMemo(
    () => cards.filter(c => new Date(c.nextReviewDate) <= new Date()),
    [cards],
  );

  const stats = useMemo(() => ({
    total: cards.length,
    due: dueCards.length,
    avgEase: cards.length > 0 ? (cards.reduce((s, c) => s + c.easeFactor, 0) / cards.length).toFixed(2) : '0.00',
    avgInterval: cards.length > 0 ? Math.round(cards.reduce((s, c) => s + c.interval, 0) / cards.length) : 0,
  }), [cards, dueCards]);

  const currentCard = dueCards[reviewIdx] ?? null;

  // ── Initial load
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const [data, srcs] = await Promise.all([listFlashcards(false), listSources()]);
      setCards(data);
      setSources(srcs);
      if (srcs.length > 0) setSelectedSourceId(srcs[0].id);
      setLoading(false);
    };
    void load();
  }, []);

  // ── Generate from source
  const onGenerate = async () => {
    if (!selectedSourceId) return;
    setGenerating(true);
    try {
      const result = await autoGenerateFlashcards(selectedSourceId, difficulty);
      const fresh = await listFlashcards(false);
      setCards(fresh);
      toast({
        title: `${result.cardsGenerated} flashcard${result.cardsGenerated !== 1 ? 's' : ''} generated`,
        description: `${DIFFICULTY_CONFIG[difficulty].label} difficulty`,
      });
      setTab('browse');
    } catch (err) {
      toast({
        title: 'Generation failed',
        description: err instanceof Error ? err.message : 'Try again',
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  // ── Manual create
  const onCreate = async () => {
    if (!front.trim() || !back.trim()) return;
    setCreating(true);
    try {
      const card = await createFlashcard({ front: front.trim(), back: back.trim(), subject: subject.trim() || undefined });
      setCards(prev => [card, ...prev]);
      setFront(''); setBack(''); setSubject('');
      toast({ title: 'Flashcard created' });
      setTab('browse');
    } catch (err) {
      toast({ title: 'Failed to create flashcard', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    } finally {
      setCreating(false);
    }
  };

  // ── Review
  const onReview = async (quality: number) => {
    if (!currentCard) return;
    try {
      const updated = await reviewFlashcard(currentCard.id, quality);
      setCards(prev => prev.map(c => c.id === updated.id ? updated : c));
      setShowBack(false);
      if (quality >= 3 && user) {
        const res = awardXpEvent({ userId: user.id, event: { type: 'flashcard_reviewed', meta: { quality } }, hasAnyXp: xp > 0 });
        if (res.xpDelta > 0) addXP(res.xpDelta);
      }
      const nextIdx = reviewIdx + 1;
      setReviewIdx(nextIdx);
      if (nextIdx >= dueCards.length) {
        setTimeout(() => {
          popEvents.emit({
            emoji: '🧠',
            headline: 'Review session complete!',
            message: "Cards locked in. Ready to test yourself? Try a mock exam while it's fresh.",
            color: '#6366f1',
            duration: 6000,
          });
        }, 600);
      }
    } catch (err) {
      toast({ title: 'Failed to save review', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    }
  };

  const onDelete = async (cardId: string) => {
    try {
      await deleteFlashcard(cardId);
      setCards(prev => prev.filter(c => c.id !== cardId));
      toast({ title: 'Flashcard deleted' });
    } catch (err) {
      toast({ title: 'Failed to delete', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    }
  };

  const startReview = () => {
    if (dueCards.length === 0) {
      toast({ title: 'No cards due today', description: "You're all caught up!" });
      return;
    }
    setReviewIdx(0);
    setShowBack(false);
    setTab('review');
  };

  // ── Layout classes
  const wrapClass = embedded ? 'h-full flex flex-col' : 'bg-background';
  const innerClass = embedded
    ? 'flex-1 min-h-0 flex flex-col overflow-hidden px-6 py-5'
    : 'px-4 py-5 sm:px-6 sm:py-8 max-w-6xl sm:mx-auto';

  return (
    <div className={wrapClass}>
      <div className={innerClass}>
        {/* Header */}
        <div className="mb-4">
          <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>Flashcards</h1>
          <p className="text-muted-foreground text-sm">Spaced repetition with SM-2 for long-term retention.</p>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          {[
            { label: 'Total cards',  value: stats.total },
            { label: 'Due today',    value: stats.due },
            { label: 'Avg ease',     value: stats.avgEase },
            { label: 'Avg interval', value: `${stats.avgInterval}d` },
          ].map(s => (
            <Card key={s.label} className="p-4">
              <p className="text-2xl font-bold text-foreground">{s.value}</p>
              <p className="text-xs text-muted-foreground">{s.label}</p>
            </Card>
          ))}
        </div>

        {/* SM-2 due-card reminder */}
        {dueCards.length > 0 && tab !== 'review' && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 dark:border-blue-800/50 bg-blue-50 dark:bg-blue-950/20 px-4 py-3 mb-4">
            <div>
              <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
                {dueCards.length} card{dueCards.length !== 1 ? 's' : ''} due for review
              </p>
              <p className="text-xs text-blue-600 dark:text-blue-400 mt-0.5">
                SM-2 spaced repetition — review now to lock them in long-term.
              </p>
            </div>
            <Button size="sm" onClick={startReview} className="shrink-0">
              Review now
            </Button>
          </div>
        )}

        {/* Tabs */}
        <Card className={`p-5 ${embedded ? 'flex-1 flex flex-col min-h-0 overflow-hidden' : ''}`}>
          <Tabs
            value={tab}
            onValueChange={(v) => setTab(v as typeof tab)}
            className={embedded ? 'flex-1 flex flex-col min-h-0' : ''}
          >
            <TabsList>
              <TabsTrigger value="generate">Generate</TabsTrigger>
              <TabsTrigger value="browse">Browse</TabsTrigger>
              <TabsTrigger value="create">Manual</TabsTrigger>
              <TabsTrigger value="review">Review</TabsTrigger>
            </TabsList>

            {/* ── GENERATE TAB ── */}
            <TabsContent value="generate" className={embedded ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
              <div className="mt-4 space-y-6 max-w-xl">
                {/* Source picker */}
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Pick a source</p>
                  {loading ? (
                    <p className="text-muted-foreground text-sm">Loading sources…</p>
                  ) : sources.length === 0 ? (
                    <div className="rounded-xl border border-border px-5 py-6 text-center">
                      <p className="text-sm text-muted-foreground">
                        No sources yet — upload study materials in the Sources tab first.
                      </p>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-border overflow-hidden">
                      {sources.map((src, idx) => (
                        <button
                          key={src.id}
                          onClick={() => setSelectedSourceId(src.id)}
                          className={`w-full text-left flex items-center gap-3 px-4 py-3 transition-colors
                            ${selectedSourceId === src.id ? 'bg-muted' : 'hover:bg-muted/40'}
                            ${idx !== 0 ? 'border-t border-border' : ''}`}
                        >
                          <span className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-colors
                            ${selectedSourceId === src.id ? 'border-foreground' : 'border-border'}`}
                          >
                            {selectedSourceId === src.id && <span className="w-2 h-2 rounded-full bg-foreground" />}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-sm text-foreground truncate">{src.title}</span>
                            {src.sourceType && (
                              <span className="block text-xs text-muted-foreground uppercase tracking-wide">{src.sourceType}</span>
                            )}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Difficulty selector */}
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Question difficulty</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {DIFFICULTIES.map(d => {
                      const cfg = DIFFICULTY_CONFIG[d];
                      const active = difficulty === d;
                      return (
                        <button
                          key={d}
                          onClick={() => setDifficulty(d)}
                          className={`text-left px-4 py-3 rounded-xl border transition-colors ${
                            active
                              ? 'border-foreground bg-secondary'
                              : 'border-border hover:bg-muted/40'
                          }`}
                        >
                          <p className={`text-sm font-medium mb-0.5 ${active ? 'text-foreground' : 'text-foreground/80'}`}>
                            {cfg.label}
                          </p>
                          <p className="text-xs text-muted-foreground leading-snug">{cfg.description}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Button
                  onClick={onGenerate}
                  disabled={generating || !selectedSourceId || sources.length === 0}
                  className="w-full rounded-full"
                >
                  {generating ? 'Generating…' : `Generate flashcards — ${DIFFICULTY_CONFIG[difficulty].label}`}
                </Button>
              </div>
            </TabsContent>

            {/* ── BROWSE TAB ── */}
            <TabsContent value="browse" className={embedded ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
              <div className="mt-4">
                {loading ? (
                  <p className="text-muted-foreground text-sm">Loading…</p>
                ) : cards.length === 0 ? (
                  <div className="text-center py-10">
                    <p className="text-muted-foreground mb-4">No flashcards yet.</p>
                    <Button variant="secondary" onClick={() => setTab('generate')}>Generate from a source</Button>
                  </div>
                ) : (
                  <div>
                    <Button onClick={startReview} disabled={dueCards.length === 0} className="mb-6">
                      Review {dueCards.length} due card{dueCards.length !== 1 ? 's' : ''}
                    </Button>
                    {Object.entries(grouped).map(([subj, subjectCards]) => (
                      <div key={subj} className="mb-6">
                        <h3 className="text-sm font-semibold text-foreground mb-3 uppercase tracking-wide">{subj}</h3>
                        <div className="space-y-2">
                          {subjectCards.map(card => (
                            <Card key={card.id} className="p-3 hover:bg-muted/50 transition-colors">
                              <div className="flex justify-between items-start">
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-foreground">{card.front}</p>
                                  <p className="text-xs text-muted-foreground mt-1 truncate">{card.back}</p>
                                  <div className="flex gap-2 mt-2 text-xs text-muted-foreground flex-wrap">
                                    <span>×{card.reviewCount}</span>
                                    <span>·</span>
                                    <span>ease {card.easeFactor.toFixed(2)}</span>
                                    <span>·</span>
                                    <span>{card.interval}d interval</span>
                                    <span>·</span>
                                    <span>{getDaysSinceReview(card.lastReviewDate)}</span>
                                  </div>
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => onDelete(card.id)} className="ml-2 shrink-0">Delete</Button>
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

            {/* ── MANUAL CREATE TAB ── */}
            <TabsContent value="create" className={embedded ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
              <div className="mt-4 space-y-4 max-w-xl">
                <div>
                  <label className="text-sm text-muted-foreground mb-2 block">Card type</label>
                  <div className="grid grid-cols-2 gap-2">
                    {getAllTemplates().map(t => (
                      <button
                        key={t.id}
                        onClick={() => setTemplate(t.id)}
                        className={`p-3 rounded-xl border transition-colors text-left ${template === t.id ? 'border-foreground bg-secondary' : 'border-border hover:bg-muted/40'}`}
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
                  <Input value={subject} onChange={e => setSubject(e.target.value)} placeholder="e.g. Biology, History, Law" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">{getTemplate(template).frontLabel}</label>
                  <Input value={front} onChange={e => setFront(e.target.value)} placeholder={getTemplate(template).frontPlaceholder} />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground">{getTemplate(template).backLabel}</label>
                  <Textarea value={back} onChange={e => setBack(e.target.value)} className="min-h-[120px]" placeholder={getTemplate(template).backPlaceholder} />
                </div>
                <Button onClick={onCreate} disabled={!front.trim() || !back.trim() || creating} className="rounded-full">
                  {creating ? 'Creating…' : 'Create flashcard'}
                </Button>
              </div>
            </TabsContent>

            {/* ── REVIEW TAB ── */}
            <TabsContent value="review" className={embedded ? 'flex-1 min-h-0 overflow-y-auto' : ''}>
              {currentCard ? (
                <div className="mt-4 max-w-2xl mx-auto">
                  <p className="text-sm text-muted-foreground mb-4">
                    Card {reviewIdx + 1} of {dueCards.length}
                  </p>
                  <Card className="p-8 mb-6 min-h-[280px] flex flex-col justify-center items-center">
                    <p className="text-xl font-semibold text-foreground mb-4 text-center">{currentCard.front}</p>
                    {showBack && (
                      <div className="border-t pt-6 mt-4 w-full">
                        <p className="text-base text-foreground text-center">{currentCard.back}</p>
                      </div>
                    )}
                  </Card>
                  {!showBack ? (
                    <Button onClick={() => setShowBack(true)} className="w-full rounded-full">Show answer</Button>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs text-muted-foreground text-center mb-3">How well did you know it?</p>
                      <div className="grid grid-cols-3 gap-2">
                        <Button variant="destructive" onClick={() => onReview(0)}>Again</Button>
                        <Button variant="secondary" onClick={() => onReview(2)}>Hard</Button>
                        <Button variant="secondary" onClick={() => onReview(3)}>Good</Button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button onClick={() => onReview(4)}>Easy</Button>
                        <Button onClick={() => onReview(5)}>Nailed it</Button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-4 text-center py-10">
                  <p className="text-muted-foreground mb-4">
                    {dueCards.length === 0 ? "No cards due — you're all caught up!" : "Session complete!"}
                  </p>
                  <Button variant="secondary" onClick={() => setTab('browse')}>Back to browse</Button>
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
