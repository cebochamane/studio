import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import Navbar from '@/components/Navbar';
import { useEffect, useMemo, useState } from 'react';
import { generateMockTestFromNotes, MockTest, MockTestDifficulty, MockTestMode } from './aiMockTestGenerator';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { awardXpEvent } from '@/features/gamification/leaderboardService';
import {
  completeMockTest,
  deleteMockTestSource,
  listMockTests,
  saveMockTestSource,
  MockTestCompletion,
  MockTestSource,
} from '@/features/persistence/persistenceApi';

const MockTestPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user } = useAuth();
  const { xp, addXP } = useGame();
  const [sources, setSources] = useState<MockTestSource[]>([]);
  const [completions, setCompletions] = useState<MockTestCompletion[]>([]);

  const [activeId, setActiveId] = useState<string | null>(null);
  const active = useMemo(() => sources.find(s => s.id === activeId) ?? null, [sources, activeId]);

  const [folder, setFolder] = useState(active?.folder ?? 'General');
  const [title, setTitle] = useState(active?.title ?? '');
  const [notes, setNotes] = useState(active?.notes ?? '');
  const [difficulty, setDifficulty] = useState<MockTestDifficulty>(active?.difficulty ?? 'medium');
  const [mode, setMode] = useState<MockTestMode>(active?.mode ?? 'mixed');
  const [generated, setGenerated] = useState<MockTest | null>(null);
  const [completed, setCompleted] = useState(false);
  const [marked, setMarked] = useState(false);
  const [mcqAnswers, setMcqAnswers] = useState<Record<string, number>>({});
  const [shortAnswers, setShortAnswers] = useState<Record<string, string>>({});
  const [essayAnswers, setEssayAnswers] = useState<Record<string, string>>({});
  const [selfChecks, setSelfChecks] = useState<Record<string, boolean>>({});

  const completionSet = useMemo(() => new Set(completions.map(item => item.mockTestId)), [completions]);

  const reload = async () => {
    const data = await listMockTests();
    setSources(data.sources.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
    setCompletions(data.completions);
  };

  useEffect(() => {
    void reload();
  }, []);

  const selectSource = (s: MockTestSource) => {
    setActiveId(s.id);
    setFolder(s.folder);
    setTitle(s.title);
    setNotes(s.notes);
    setDifficulty(s.difficulty ?? 'medium');
    setMode(s.mode ?? 'mixed');
    setGenerated(null);
    setCompleted(completionSet.has(s.id));
    setMarked(false);
    setMcqAnswers({});
    setShortAnswers({});
    setEssayAnswers({});
    setSelfChecks({});
  };

  const resetForm = () => {
    setActiveId(null);
    setFolder('General');
    setTitle('');
    setNotes('');
    setDifficulty('medium');
    setMode('mixed');
    setGenerated(null);
    setCompleted(false);
    setMarked(false);
    setMcqAnswers({});
    setShortAnswers({});
    setEssayAnswers({});
    setSelfChecks({});
  };

  const canSave = folder.trim().length > 0 && title.trim().length > 0 && notes.trim().length > 0;

  const onSave = () => {
    void (async () => {
      if (!canSave) return;
      const item = await saveMockTestSource({
        id: activeId ?? undefined,
        folder: folder.trim(),
        title: title.trim(),
        notes,
        difficulty,
        mode,
        generatedJson: generated ? JSON.stringify(generated) : undefined,
      });
      setActiveId(item.id);
      await reload();
    })();
  };

  const onDelete = () => {
    void (async () => {
      if (!activeId) return;
      await deleteMockTestSource(activeId);
      resetForm();
      await reload();
    })();
  };

  const onGenerate = () => {
    void (async () => {
      if (!notes.trim()) return;
      const test = generateMockTestFromNotes({
        title: title.trim() ? `${title.trim()} — Mock Test` : 'Mock Test',
        notes,
        difficulty,
        mode,
      });
      setGenerated(test);
      setMarked(false);
      setMcqAnswers({});
      setShortAnswers({});
      setEssayAnswers({});
      setSelfChecks({});

      const saved = await saveMockTestSource({
        id: activeId ?? undefined,
        folder: folder.trim(),
        title: title.trim() || 'Mock Test',
        notes,
        difficulty,
        mode,
        generatedJson: JSON.stringify(test),
      });
      setActiveId(saved.id);
      setCompleted(completionSet.has(saved.id));
      await reload();
    })();
  };

  const onMarkCompleted = () => {
    void (async () => {
      if (!user || !generated || !activeId) return;
      if (completionSet.has(activeId)) return;

      await completeMockTest({
        mockTestId: activeId,
        scoreJson: JSON.stringify({
          mcqScore,
          selfScore,
          totalMcq: generated.multipleChoice.length,
          totalSelfChecks: Object.keys(selfChecks).length,
        }),
        marked: true,
      });

      const res = awardXpEvent({ userId: user.id, event: { type: 'mock_test_completed' }, hasAnyXp: xp > 0 });
      if (res.xpDelta > 0) addXP(res.xpDelta);
      setCompleted(true);
      await reload();
    })();
  };

  const mcqScore = generated
    ? generated.multipleChoice.reduce((acc, q) => acc + (mcqAnswers[q.id] === q.answerIndex ? 1 : 0), 0)
    : 0;

  const selfScore = generated
    ? Object.values(selfChecks).reduce((acc, v) => acc + (v ? 1 : 0), 0)
    : 0;

  useEffect(() => {
    if (!activeId) return;
    setCompleted(completionSet.has(activeId));
  }, [activeId, completionSet]);

  return (
    <div className={embedded ? 'h-full flex flex-col' : 'h-[100dvh] flex flex-col overflow-hidden bg-background'}>
      {!embedded && <Navbar />}
      <div className={embedded ? 'flex-1 min-h-0 flex flex-col overflow-hidden px-6 py-5' : 'flex-1 min-h-0 flex flex-col overflow-hidden px-4 py-5 sm:px-6 sm:py-6 max-w-6xl mx-auto w-full'}>
        <div className="flex items-start justify-between gap-4 mb-4 shrink-0">
          <div>
            <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '28px', fontWeight: 500 }}>Mock Test Generator</h1>
            <p className="text-sm text-muted-foreground">Paste notes, save them into a folder, and generate a full mock exam.</p>
          </div>
          <Button variant="secondary" onClick={resetForm}>New Source</Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 min-h-0">
          <Card className="p-4 md:col-span-1 flex flex-col overflow-hidden">
            <p className="text-sm font-medium text-foreground mb-3 shrink-0">Saved sources</p>
            <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
              {sources.length === 0 ? (
                <p className="text-sm text-muted-foreground">No saved sources yet.</p>
              ) : (
                sources.map(s => (
                  <button
                    key={s.id}
                    onClick={() => selectSource(s)}
                    className={`w-full text-left rounded-md px-3 py-2 border transition-colors ${activeId === s.id ? 'bg-muted border-border' : 'bg-background border-border hover:bg-muted/50'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground truncate">{s.title}</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">mock-tests/{s.folder}</p>
                  </button>
                ))
              )}
            </div>
          </Card>

          <Card className="p-5 md:col-span-2 flex flex-col overflow-hidden">
            <Tabs defaultValue="build" className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <TabsList className="shrink-0">
                <TabsTrigger value="build">Build</TabsTrigger>
                <TabsTrigger value="output">Output</TabsTrigger>
              </TabsList>

              <TabsContent value="build" className="flex-1 min-h-0 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="text-sm text-muted-foreground">Folder (subject)</label>
                    <Input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="e.g. Life Sciences" />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Title</label>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Term 2 Revision Notes" />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="text-sm text-muted-foreground">Difficulty</label>
                    <select
                      className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as MockTestDifficulty)}
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Format</label>
                    <select
                      className="mt-1 w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
                      value={mode}
                      onChange={(e) => setMode(e.target.value as MockTestMode)}
                    >
                      <option value="mixed">Mixed</option>
                      <option value="mcq">MCQ only</option>
                      <option value="short">Short Answer only</option>
                    </select>
                  </div>
                </div>

                <div className="mt-4">
                  <label className="text-sm text-muted-foreground">Notes</label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Paste or type study notes here..."
                    className="min-h-[120px]"
                  />
                </div>

                <Separator className="my-5" />

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button onClick={() => void onGenerate()} disabled={!notes.trim()}>Generate Mock Test</Button>
                  <Button variant="secondary" onClick={() => void onSave()} disabled={!canSave}>Save to mock-tests/{folder.trim() || '…'}</Button>
                  {activeId ? <Button variant="destructive" onClick={() => void onDelete()}>Delete</Button> : null}
                </div>
              </TabsContent>

              <TabsContent value="output" className="flex-1 min-h-0 overflow-y-auto">
                <div className="mt-4">
                  {!generated ? (
                    <p className="text-sm text-muted-foreground">Generate a mock test to see output here.</p>
                  ) : (
                    <div className="space-y-6">
                      <div>
                        <h2 className="text-foreground" style={{ fontSize: '18px', fontWeight: 600 }}>{generated.title}</h2>
                        <p className="text-xs text-muted-foreground">Generated {new Date(generated.createdAt).toLocaleString()}</p>
                        <p className="text-xs text-muted-foreground mt-1">Difficulty: {generated.difficulty} · Format: {generated.mode}</p>
                        <div className="mt-3 flex flex-wrap gap-3">
                          <Button onClick={() => void onMarkCompleted()} disabled={!user || completed || !activeId}>
                            {completed ? 'Mock Test Completed' : 'Mark Mock Test Completed'}
                          </Button>
                          <Button variant="secondary" onClick={() => setMarked(true)} disabled={marked}>
                            {marked ? 'Marked' : 'Mark Answers'}
                          </Button>
                        </div>
                        {marked && (
                          <div className="mt-3 text-sm text-muted-foreground">
                            MCQ score: {mcqScore} / {generated.multipleChoice.length}
                            {Object.keys(selfChecks).length > 0 ? ` · Self-marked: ${selfScore}` : ''}
                          </div>
                        )}
                      </div>

                      <Card className="p-4">
                        <h3 className="text-foreground font-medium mb-3">Multiple Choice</h3>
                        <div className="space-y-4">
                          {generated.multipleChoice.map((q, idx) => (
                            <div key={q.id}>
                              <p className="text-sm text-foreground font-medium">{idx + 1}. {q.question}</p>
                              <div className="mt-2 space-y-2 text-sm text-muted-foreground">
                                {q.options.map((opt, i) => (
                                  <label key={i} className="flex items-start gap-2 cursor-pointer">
                                    <input
                                      type="radio"
                                      name={`mcq_${q.id}`}
                                      checked={mcqAnswers[q.id] === i}
                                      onChange={() => setMcqAnswers(prev => ({ ...prev, [q.id]: i }))}
                                    />
                                    <span>{opt}</span>
                                  </label>
                                ))}
                              </div>
                              {marked && (
                                <p className="text-xs mt-2 text-muted-foreground">
                                  Answer: {q.options[q.answerIndex]} · {q.explanation}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </Card>

                      <Card className="p-4">
                        <h3 className="text-foreground font-medium mb-3">Short Answer</h3>
                        <div className="space-y-4">
                          {generated.shortAnswers.map((q, idx) => (
                            <div key={q.id}>
                              <p className="text-sm text-foreground font-medium">{idx + 1}. {q.question}</p>
                              <Textarea
                                value={shortAnswers[q.id] ?? ''}
                                onChange={(e) => setShortAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                                className="mt-2 min-h-[90px]"
                                placeholder="Type your answer..."
                              />
                              {marked && (
                                <div className="mt-2 text-xs text-muted-foreground">
                                  <p>Memo: {q.memo}</p>
                                  <label className="flex items-center gap-2 mt-2">
                                    <input
                                      type="checkbox"
                                      checked={selfChecks[q.id] ?? false}
                                      onChange={(e) => setSelfChecks(prev => ({ ...prev, [q.id]: e.target.checked }))}
                                    />
                                    <span>I got this mostly correct</span>
                                  </label>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </Card>

                      <Card className="p-4">
                        <h3 className="text-foreground font-medium mb-3">Essay</h3>
                        <div className="space-y-4">
                          {generated.essays.map((q, idx) => (
                            <div key={q.id}>
                              <p className="text-sm text-foreground font-medium">{idx + 1}. {q.prompt}</p>
                              <Textarea
                                value={essayAnswers[q.id] ?? ''}
                                onChange={(e) => setEssayAnswers(prev => ({ ...prev, [q.id]: e.target.value }))}
                                className="mt-2 min-h-[120px]"
                                placeholder="Draft your answer..."
                              />
                              {marked && (
                                <div className="mt-2 text-xs text-muted-foreground">
                                  <p>Guidance: {q.memo}</p>
                                  <label className="flex items-center gap-2 mt-2">
                                    <input
                                      type="checkbox"
                                      checked={selfChecks[q.id] ?? false}
                                      onChange={(e) => setSelfChecks(prev => ({ ...prev, [q.id]: e.target.checked }))}
                                    />
                                    <span>I hit the key points</span>
                                  </label>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </Card>

                      {marked && (
                        <Card className="p-4">
                          <h3 className="text-foreground font-medium mb-3">Answer Memo</h3>
                          <pre className="text-xs whitespace-pre-wrap text-muted-foreground">{generated.answerMemo}</pre>
                        </Card>
                      )}
                    </div>
                  )}
                </div>
              </TabsContent>
            </Tabs>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default MockTestPage;
