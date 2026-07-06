import { useCallback, useEffect, useRef, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { addAssessment, getCourse, listCourses, recordMark } from './gradesApi';
import type { Assessment, Course } from './gradesApi';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ExistingRow {
  kind: 'existing';
  assessment: Assessment;
  score: string;
  maxScore: string;
  dirty: boolean;
}

interface NewRow {
  kind: 'new';
  id: string; // local temp key
  assessmentType: string;
  name: string;
  weight: string;
  score: string;
  maxScore: string;
}

type Row = ExistingRow | NewRow;

// ─── Section config ───────────────────────────────────────────────────────────

const SECTIONS: { type: string; label: string; singular: string }[] = [
  { type: 'assignment', label: 'Assignments', singular: 'assignment' },
  { type: 'quiz',       label: 'Quizzes',     singular: 'quiz' },
  { type: 'test',       label: 'Tests',       singular: 'test' },
  { type: 'exam',       label: 'Exams',       singular: 'exam' },
  { type: 'project',    label: 'Projects',    singular: 'project' },
  { type: 'other',      label: 'Other',       singular: 'item' },
];

function normaliseType(raw: string): string {
  const t = raw?.toLowerCase() ?? 'other';
  return SECTIONS.find(s => s.type === t)?.type ?? 'other';
}

// ─── Calculation ──────────────────────────────────────────────────────────────

function parseScore(score: string, max: string): number | null {
  const s = Number(score), m = Number(max);
  if (!score || !max || m <= 0 || isNaN(s) || isNaN(m)) return null;
  return (s / m) * 100;
}

function weightedAverage(rows: Row[]): number | null {
  let num = 0, den = 0;
  for (const r of rows) {
    const weight = r.kind === 'existing' ? r.assessment.weight : Number(r.weight) || 0;
    const pct = parseScore(r.score, r.kind === 'existing' ? r.maxScore : r.maxScore);
    if (pct !== null && weight > 0) {
      num += pct * weight;
      den += weight;
    }
  }
  return den > 0 ? num / den : null;
}

function pctLabel(score: string, max: string): string {
  const p = parseScore(score, max);
  return p !== null ? p.toFixed(1) + '%' : '—';
}

function pctColor(score: string, max: string): string {
  const p = parseScore(score, max);
  if (p === null) return 'text-muted-foreground';
  if (p >= 75) return 'text-green-600 dark:text-green-400';
  if (p >= 50) return 'text-amber-600 dark:text-amber-400';
  return 'text-red-500';
}

function avgColor(avg: number | null): string {
  if (avg === null) return 'text-muted-foreground';
  if (avg >= 75) return 'text-green-600 dark:text-green-400';
  if (avg >= 65) return 'text-lime-600 dark:text-lime-400';
  if (avg >= 50) return 'text-amber-600 dark:text-amber-400';
  return 'text-red-500';
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  initialCourseId?: string;
}

export default function QuickGradeEntry({ open, onClose, onSaved, initialCourseId }: Props) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState(initialCourseId ?? '');
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const loadedFor = useRef('');

  // Load course list once on open
  useEffect(() => {
    if (!open) return;
    listCourses().then(c => {
      setCourses(c);
      if (!selectedCourseId && c.length > 0) setSelectedCourseId(initialCourseId ?? c[0].id);
    }).catch(() => {});
  }, [open]);

  const loadCourse = useCallback((courseId: string) => {
    if (!courseId || loadedFor.current === courseId) return;
    loadedFor.current = courseId;
    setLoading(true);
    setRows([]);
    getCourse(courseId).then(detail => {
      const breakdown = detail.grades?.assessmentBreakdown ?? [];
      // Engine returns assessmentId (not id) — handle both field names
      const markMap = new Map(breakdown.map(b => [(b as any).assessmentId ?? b.id, b]));
      setRows(detail.assessments.map((a): ExistingRow => {
        const existing = markMap.get(a.id);
        return {
          kind: 'existing',
          assessment: { ...a, assessmentType: normaliseType(a.assessmentType) },
          score: existing?.marksObtained != null ? String(existing.marksObtained) : '',
          maxScore: '100',
          dirty: false,
        };
      }));
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { if (selectedCourseId) loadCourse(selectedCourseId); }, [selectedCourseId, loadCourse]);
  useEffect(() => { if (!open) { loadedFor.current = ''; setRows([]); } }, [open]);

  function switchCourse(id: string) {
    loadedFor.current = '';
    setSelectedCourseId(id);
  }

  // ─ Mutations ─────────────────────────────────────────────────────────────

  function updateExisting(assessment: Assessment, field: 'score' | 'maxScore', val: string) {
    setRows(prev => prev.map(r =>
      r.kind === 'existing' && r.assessment.id === assessment.id
        ? { ...r, [field]: val, dirty: true }
        : r
    ));
  }

  function updateNew(id: string, patch: Partial<NewRow>) {
    setRows(prev => prev.map(r => r.kind === 'new' && r.id === id ? { ...r, ...patch } : r));
  }

  function addNewRow(assessmentType: string) {
    const newRow: NewRow = {
      kind: 'new',
      id: crypto.randomUUID(),
      assessmentType,
      name: '',
      weight: '',
      score: '',
      maxScore: '100',
    };
    setRows(prev => [...prev, newRow]);
  }

  function removeNewRow(id: string) {
    setRows(prev => prev.filter(r => !(r.kind === 'new' && r.id === id)));
  }

  // ─ Save ──────────────────────────────────────────────────────────────────

  async function handleSave() {
    const dirtyExisting = rows.filter(
      (r): r is ExistingRow => r.kind === 'existing' && r.dirty && r.score !== '' && r.maxScore !== '' && Number(r.maxScore) > 0
    );
    const validNew = rows.filter(
      (r): r is NewRow => r.kind === 'new' && r.name.trim() !== '' && Number(r.weight) > 0 && r.score !== '' && Number(r.maxScore) > 0
    );

    if (!dirtyExisting.length && !validNew.length) { onClose(); return; }
    setSaving(true);
    try {
      // Save existing marks
      await Promise.all(dirtyExisting.map(r =>
        recordMark(selectedCourseId, r.assessment.id, Number(r.score), Number(r.maxScore))
      ));

      // Create new assessments then save their marks sequentially
      for (const r of validNew) {
        const created = await addAssessment(selectedCourseId, {
          name: r.name.trim(),
          assessmentType: r.assessmentType,
          weight: Number(r.weight),
        });
        await recordMark(selectedCourseId, created.id, Number(r.score), Number(r.maxScore));
      }

      const total = dirtyExisting.length + validNew.length;
      toast({ title: 'Marks saved', description: `${total} mark${total > 1 ? 's' : ''} updated.` });
      loadedFor.current = ''; // allow re-fetch on next open so saved marks show
      onSaved?.();
      onClose();
    } catch {
      toast({ title: 'Could not save', description: 'Check your connection and try again.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  }

  // ─ Derived ───────────────────────────────────────────────────────────────

  const avg = weightedAverage(rows);
  const targetNum = courses.find(c => c.id === selectedCourseId)?.targetGrade != null
    ? Number(courses.find(c => c.id === selectedCourseId)?.targetGrade)
    : null;

  const dirtyCount = rows.filter(r =>
    r.kind === 'existing' ? r.dirty && r.score !== '' :
    r.name.trim() !== '' && Number(r.weight) > 0 && r.score !== ''
  ).length;

  // Build section → rows map (only render sections that have rows OR have been explicitly added)
  const sectionMap = new Map<string, Row[]>();
  for (const r of rows) {
    const t = r.kind === 'existing' ? r.assessment.assessmentType : r.assessmentType;
    if (!sectionMap.has(t)) sectionMap.set(t, []);
    sectionMap.get(t)!.push(r);
  }
  const activeSections = SECTIONS.filter(s => sectionMap.has(s.type));

  return (
    <Sheet open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-lg flex flex-col p-0 gap-0">

        {/* Header */}
        <SheetHeader className="px-5 pt-5 pb-3 border-b border-border shrink-0">
          <SheetTitle style={{ fontFamily: "'Lora', serif", fontWeight: 500 }}>Add grades</SheetTitle>
          {courses.length > 1 && (
            <Select value={selectedCourseId} onValueChange={switchCourse}>
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="Select a course" />
              </SelectTrigger>
              <SelectContent>
                {courses.map(c => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name || c.code || 'Unnamed course'}{c.name && c.code ? ` · ${c.code}` : ''}{c.semester ? ` · ${c.semester}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </SheetHeader>

        {/* Live average banner */}
        <div className="px-5 py-3 border-b border-border bg-muted/30 flex items-center justify-between shrink-0">
          <span className="text-sm text-muted-foreground">Weighted average</span>
          <div className="flex items-center gap-3">
            {targetNum != null && (
              <span className="text-xs text-muted-foreground">target {targetNum}%</span>
            )}
            <span
              className={`text-2xl font-semibold tabular-nums ${avgColor(avg)}`}
              style={{ fontFamily: "'Lora', serif" }}
            >
              {avg !== null ? avg.toFixed(1) + '%' : '—'}
            </span>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="px-5 py-6 space-y-4 animate-pulse">
              {[1, 2, 3].map(i => <div key={i} className="h-14 bg-muted rounded-xl" />)}
            </div>
          )}

          {!loading && rows.length === 0 && !activeSections.length && (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-muted-foreground mb-4">No assessments yet. Add some below.</p>
              <div className="flex flex-wrap gap-2 justify-center">
                {SECTIONS.slice(0, 4).map(s => (
                  <Button key={s.type} size="sm" variant="outline" onClick={() => addNewRow(s.type)} className="gap-1.5">
                    <Plus className="w-3.5 h-3.5" />
                    Add {s.singular}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {!loading && activeSections.map(section => {
            const sectionRows = sectionMap.get(section.type) ?? [];
            const totalWeight = sectionRows.reduce((acc, r) =>
              acc + (r.kind === 'existing' ? r.assessment.weight : Number(r.weight) || 0), 0
            );

            return (
              <div key={section.type} className="px-5 pt-5 pb-2">
                {/* Section header */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                      {section.label}
                    </span>
                    {totalWeight > 0 && (
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {totalWeight}% of total
                      </span>
                    )}
                  </div>
                </div>

                {/* Column labels */}
                <div className="grid grid-cols-[1fr_56px_56px_52px_28px] gap-2 px-1 mb-1">
                  <span className="text-[11px] text-muted-foreground">Name</span>
                  <span className="text-[11px] text-muted-foreground text-center">Score</span>
                  <span className="text-[11px] text-muted-foreground text-center">Out of</span>
                  <span className="text-[11px] text-muted-foreground text-right">%</span>
                  <span />
                </div>

                <div className="space-y-2 mb-3">
                  {sectionRows.map(row => {
                    if (row.kind === 'existing') {
                      const p = pctLabel(row.score, row.maxScore);
                      return (
                        <div
                          key={row.assessment.id}
                          className="grid grid-cols-[1fr_56px_56px_52px_28px] gap-2 items-center bg-card border border-border rounded-xl px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-foreground truncate">{row.assessment.name}</p>
                            <p className="text-[11px] text-muted-foreground">{row.assessment.weight}% weight</p>
                          </div>
                          <Input
                            type="number"
                            min={0}
                            placeholder="—"
                            value={row.score}
                            onChange={e => updateExisting(row.assessment, 'score', e.target.value)}
                            className="h-9 text-center text-sm px-1"
                          />
                          <Input
                            type="number"
                            min={1}
                            placeholder="100"
                            value={row.maxScore}
                            onChange={e => updateExisting(row.assessment, 'maxScore', e.target.value)}
                            className="h-9 text-center text-sm px-1"
                          />
                          <span className={`text-sm font-medium text-right tabular-nums ${pctColor(row.score, row.maxScore)}`}>
                            {p}
                          </span>
                          <span />
                        </div>
                      );
                    }

                    // New row
                    return (
                      <div
                        key={row.id}
                        className="grid grid-cols-[1fr_56px_56px_52px_28px] gap-2 items-start bg-muted/40 border border-dashed border-border rounded-xl px-3 py-2.5"
                      >
                        <div className="space-y-1.5">
                          <Input
                            placeholder={`${section.singular} name`}
                            value={row.name}
                            onChange={e => updateNew(row.id, { name: e.target.value })}
                            className="h-9 text-sm"
                          />
                          <div className="flex items-center gap-1">
                            <Input
                              type="number"
                              min={1}
                              max={100}
                              placeholder="Weight %"
                              value={row.weight}
                              onChange={e => updateNew(row.id, { weight: e.target.value })}
                              className="h-7 text-xs w-24"
                            />
                            <span className="text-xs text-muted-foreground">% weight</span>
                          </div>
                        </div>
                        <Input
                          type="number"
                          min={0}
                          placeholder="—"
                          value={row.score}
                          onChange={e => updateNew(row.id, { score: e.target.value })}
                          className="h-9 text-center text-sm px-1 mt-0"
                        />
                        <Input
                          type="number"
                          min={1}
                          placeholder="100"
                          value={row.maxScore}
                          onChange={e => updateNew(row.id, { maxScore: e.target.value })}
                          className="h-9 text-center text-sm px-1"
                        />
                        <span className={`text-sm font-medium text-right tabular-nums pt-1.5 ${pctColor(row.score, row.maxScore)}`}>
                          {pctLabel(row.score, row.maxScore)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeNewRow(row.id)}
                          className="pt-1.5 text-muted-foreground hover:text-destructive transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Add row button */}
                <button
                  type="button"
                  onClick={() => addNewRow(section.type)}
                  className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors py-1 mb-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add {section.singular}
                </button>

                <div className="h-px bg-border/60" />
              </div>
            );
          })}

          {/* Add a new section type (if not all are showing) */}
          {!loading && rows.length > 0 && (
            <div className="px-5 py-4">
              <p className="text-xs text-muted-foreground mb-2">Add another section</p>
              <div className="flex flex-wrap gap-2">
                {SECTIONS.filter(s => !sectionMap.has(s.type)).map(s => (
                  <button
                    key={s.type}
                    type="button"
                    onClick={() => addNewRow(s.type)}
                    className="flex items-center gap-1 text-xs text-muted-foreground border border-dashed border-border rounded-lg px-3 py-1.5 hover:text-foreground hover:border-foreground/30 transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-border flex items-center gap-3 shrink-0">
          <Button variant="secondary" className="flex-1" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button className="flex-1" onClick={handleSave} disabled={saving || dirtyCount === 0}>
            {saving ? 'Saving…' : dirtyCount > 0 ? `Save ${dirtyCount} mark${dirtyCount > 1 ? 's' : ''}` : 'No changes'}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
