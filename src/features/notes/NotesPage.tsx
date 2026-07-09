import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { deleteNote, listNotes, Note, NoteTag, upsertNote } from './notesStorage';
import { useMemo, useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useGame } from '@/contexts/GameContext';
import { awardXpEvent } from '@/features/gamification/leaderboardService';

const TAGS: NoteTag[] = ['exam', 'lecture', 'summary'];
const TAG_LABELS = (isHighSchool: boolean): Record<NoteTag, string> => ({
  exam: 'exam',
  lecture: isHighSchool ? 'class' : 'lecture',
  summary: 'summary',
});

function newId() {
  return crypto.randomUUID?.() ?? `note_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

const NotesPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  const tagLabel = TAG_LABELS(isHighSchool);
  const { xp, addXP } = useGame();
  const [refreshKey, setRefreshKey] = useState(0);
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const data = await listNotes();
      setNotes(data);
      setLoading(false);
    };
    void refreshKey;
    void load();
  }, [refreshKey]);

  const [activeId, setActiveId] = useState<string | null>(null);
  const active = useMemo(() => notes.find(n => n.id === activeId) ?? null, [notes, activeId]);

  const [subject, setSubject] = useState(active?.subject ?? '');
  const [title, setTitle] = useState(active?.title ?? '');
  const [content, setContent] = useState(active?.content ?? '');
  const [tags, setTags] = useState<NoteTag[]>(active?.tags ?? []);

  // Keep form in sync when selecting a note
  const selectNote = (note: Note) => {
    setActiveId(note.id);
    setSubject(note.subject);
    setTitle(note.title);
    setContent(note.content);
    setTags(note.tags);
  };

  const resetForm = () => {
    setActiveId(null);
    setSubject('');
    setTitle('');
    setContent('');
    setTags([]);
  };

  const toggleTag = (tag: NoteTag) => {
    setTags(prev => (prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]));
  };

  const canSave = subject.trim().length > 0 && title.trim().length > 0 && content.trim().length > 0;

  const onSave = async () => {
    if (!canSave) return;
    const isNew = !activeId;
    await upsertNote({
      id: activeId ?? newId(),
      subject,
      title,
      content,
      tags,
    });
    if (isNew && user) {
      const res = awardXpEvent({ userId: user.id, event: { type: 'note_created' }, hasAnyXp: xp > 0 });
      if (res.xpDelta > 0) addXP(res.xpDelta);
    }
    setRefreshKey(k => k + 1);
  };

  const onDelete = async () => {
    if (!activeId) return;
    await deleteNote(activeId);
    resetForm();
    setRefreshKey(k => k + 1);
  };

  return (
    <div className={embedded ? 'h-full flex flex-col' : 'bg-background'}>
      <div className={embedded ? 'flex-1 min-h-0 flex flex-col overflow-hidden px-6 py-5' : 'px-4 py-5 sm:px-6 sm:py-8 max-w-6xl sm:mx-auto'}>
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>Notes Hub</h1>
            <p className="text-muted-foreground">Store {isHighSchool ? 'class' : 'lecture'} notes in your account, organise by subject, and tag them for quick revision.</p>
          </div>
          <Button variant="secondary" onClick={resetForm}>New Note</Button>
        </div>

        <div className={embedded ? 'grid grid-cols-1 md:grid-cols-3 gap-4 flex-1 min-h-0' : 'grid grid-cols-1 md:grid-cols-3 gap-4'}>
          <Card className={`p-4 lg:col-span-1 ${embedded ? 'flex flex-col overflow-hidden' : ''}`}>
            <p className="text-sm font-medium text-foreground mb-3">Your notes</p>
            <div className={embedded ? 'flex-1 min-h-0 overflow-y-auto space-y-2' : 'space-y-2'}>
              {loading ? (
                <p className="text-sm text-muted-foreground">Loading notes…</p>
              ) : notes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No notes yet. Create your first one.</p>
              ) : (
                notes.map(n => (
                  <button
                    key={n.id}
                    onClick={() => selectNote(n)}
                    className={`w-full text-left rounded-md px-3 py-2 border transition-colors ${activeId === n.id ? 'bg-muted border-border' : 'bg-background border-border hover:bg-muted/50'}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground truncate">{n.title}</p>
                      <span className="text-xs text-muted-foreground">{n.subject}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {n.tags.map(t => (
                        <Badge key={t} variant="secondary">{tagLabel[t]}</Badge>
                      ))}
                    </div>
                  </button>
                ))
              )}
            </div>
          </Card>

          <Card className={`p-5 lg:col-span-2 ${embedded ? 'flex flex-col overflow-hidden' : ''}`}>
            <Tabs defaultValue="edit" className={embedded ? 'flex-1 flex flex-col min-h-0' : ''}>
              <TabsList>
                <TabsTrigger value="edit">New / Edit</TabsTrigger>
                <TabsTrigger value="help">Tips</TabsTrigger>
              </TabsList>

              <TabsContent value="edit" className={embedded ? 'flex-1 flex flex-col min-h-0 overflow-y-auto' : ''}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="text-sm text-muted-foreground">Subject</label>
                    <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Physical Science" />
                  </div>
                  <div>
                    <label className="text-sm text-muted-foreground">Title</label>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Newton's Laws (Summary)" />
                  </div>
                </div>

                <div className="mt-4">
                  <label className="text-sm text-muted-foreground">Tags</label>
                  <div className="flex flex-wrap gap-2 mt-2">
                    {TAGS.map(t => (
                      <Button
                        key={t}
                        type="button"
                        variant={tags.includes(t) ? 'default' : 'secondary'}
                        onClick={() => toggleTag(t)}
                        className="h-8"
                      >
                        {tagLabel[t]}
                      </Button>
                    ))}
                  </div>
                </div>

                <div className={`mt-4 ${embedded ? 'flex-1 flex flex-col min-h-0' : ''}`}>
                  <label className="text-sm text-muted-foreground">Content</label>
                  <Textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={isHighSchool ? 'Paste class notes here...' : 'Paste lecture notes here...'}
                    className={embedded ? 'flex-1 min-h-0 resize-none mt-1' : 'min-h-[220px]'}
                  />
                </div>

                <Separator className="my-4" />

                <div className="flex flex-col sm:flex-row gap-3">
                  <Button onClick={onSave} disabled={!canSave}>{activeId ? 'Save Changes' : 'Save Note'}</Button>
                  {activeId ? (
                    <Button variant="destructive" onClick={onDelete}>Delete</Button>
                  ) : null}
                </div>
              </TabsContent>

              <TabsContent value="help">
                <div className="mt-4 space-y-3 text-sm text-muted-foreground">
                  <p><span className="text-foreground font-medium">{isHighSchool ? 'Class' : 'Lecture'}</span>: paste raw {isHighSchool ? 'class' : 'lecture'} notes.</p>
                  <p><span className="text-foreground font-medium">Summary</span>: rewrite in your own words for fast review.</p>
                  <p><span className="text-foreground font-medium">Exam</span>: store worked examples, past paper notes, and common mistakes.</p>
                </div>
              </TabsContent>
            </Tabs>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default NotesPage;
