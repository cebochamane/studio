import { useEffect, useRef, useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { getCourse, listCourses, recordMark } from './gradesApi';
import type { Assessment, Course } from './gradesApi';

interface EntryRow {
  assessment: Assessment;
  score: string;
  maxScore: string;
  originalScore?: number;
  originalMax?: number;
  dirty: boolean;
}

function weightedAverage(rows: EntryRow[]): number | null {
  const graded = rows.filter(r => r.score !== '' && r.maxScore !== '' && Number(r.maxScore) > 0);
  if (!graded.length) return null;
  const num = graded.reduce((acc, r) => acc + (Number(r.score) / Number(r.maxScore)) * 100 * r.assessment.weight, 0);
  const den = graded.reduce((acc, r) => acc + r.assessment.weight, 0);
  return den > 0 ? num / den : null;
}

function avgColor(avg: number | null) {
  if (avg === null) return 'text-muted-foreground';
  if (avg >= 75) return 'text-green-600 dark:text-green-400';
  if (avg >= 65) return 'text-lime-600 dark:text-lime-400';
  if (avg >= 50) return 'text-amber-600 dark:text-amber-400';
  return 'text-red-500';
}

function pct(score: string, max: string): string {
  const s = Number(score), m = Number(max);
  if (!score || !max || m <= 0 || isNaN(s) || isNaN(m)) return '';
  return ((s / m) * 100).toFixed(1) + '%';
}

const TYPE_ORDER = ['assignment', 'test', 'exam', 'project', 'other'];
const TYPE_LABEL: Record<string, string> = {
  assignment: 'Assignments',
  test: 'Tests',
  exam: 'Exams',
  project: 'Projects',
  other: 'Other',
};

function groupByType(rows: EntryRow[]): [string, EntryRow[]][] {
  const map = new Map<string, EntryRow[]>();
  for (const row of rows) {
    const key = (row.assessment.assessmentType || 'other').toLowerCase();
    const bucket = TYPE_ORDER.includes(key) ? key : 'other';
    if (!map.has(bucket)) map.set(bucket, []);
    map.get(bucket)!.push(row);
  }
  return TYPE_ORDER.filter(t => map.has(t)).map(t => [t, map.get(t)!]);
}

interface Props {
  open: boolean;
  onClose: () => void;
  onSaved?: () => void;
  initialCourseId?: string;
}

export default function QuickGradeEntry({ open, onClose, onSaved, initialCourseId }: Props) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(initialCourseId ?? '');
  const [rows, setRows] = useState<EntryRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const loadedCourseId = useRef<string>('');

  // Load course list once on open
  useEffect(() => {
    if (!open) return;
    listCourses().then(c => {
      setCourses(c);
      if (!selectedCourseId && c.length > 0) setSelectedCourseId(initialCourseId ?? c[0].id);
    }).catch(() => {});
  }, [open]);

  // Load assessments + marks when course changes
  useEffect(() => {
    if (!selectedCourseId || loadedCourseId.current === selectedCourseId) return;
    loadedCourseId.current = selectedCourseId;
    setLoading(true);
    setRows([]);
    getCourse(selectedCourseId).then(detail => {
      const breakdown = detail.grades?.assessmentBreakdown ?? [];
      const markMap = new Map(breakdown.map(b => [b.id, b]));
      setRows(detail.assessments.map(a => {
        const existing = markMap.get(a.id);
        const score = existing?.marksObtained != null ? String(existing.marksObtained) : '';
        const max = score !== '' ? '100' : '';
        return {
          assessment: a,
          score,
          maxScore: max,
          originalScore: existing?.marksObtained,
          originalMax: 100,
          dirty: false,
        };
      }));
    }).catch(() => {}).finally(() => setLoading(false));
  }, [selectedCourseId]);

  // Reset when closed
  useEffect(() => {
    if (!open) {
      loadedCourseId.current = '';
      setRows([]);
    }
  }, [open]);

  function handleScoreChange(idx: number, field: 'score' | 'maxScore', val: string) {
    setRows(prev => prev.map((r, i) => i !== idx ? r : { ...r, [field]: val, dirty: true }));
  }

  async function handleSave() {
    const dirty = rows.filter(r => r.dirty && r.score !== '' && r.maxScore !== '' && Number(r.maxScore) > 0);
    if (!dirty.length) { onClose(); return; }
    setSaving(true);
    try {
      await Promise.all(dirty.map(r => recordMark(
        selectedCourseId,
        r.assessment.id,
        Number(r.score),
        Number(r.maxScore),
      )));
      toast({ title: 'Marks saved', description: `${dirty.length} mark${dirty.length > 1 ? 's' : ''} updated.` });
      onSaved?.();
      onClose();
    } catch {
      toast({ title: 'Could not save', description: 'Check your connection and try again.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  }

  const avg = weightedAverage(rows);
  const target = courses.find(c => c.id === selectedCourseId)?.targetGrade;
  const targetNum = target != null ? Number(target) : null;
  const grouped = groupByType(rows);
  const dirtyCount = rows.filter(r => r.dirty && r.score !== '').length;

  return (
    <Sheet open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-lg flex flex-col p-0 gap-0">
        <SheetHeader className="px-5 pt-5 pb-3 border-b border-border">
          <SheetTitle style={{ fontFamily: "'Lora', serif", fontWeight: 500 }}>
            Add grades
          </SheetTitle>

          {courses.length > 1 && (
            <Select value={selectedCourseId} onValueChange={v => { loadedCourseId.current = ''; setSelectedCourseId(v); }}>
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="Select a course" />
              </SelectTrigger>
              <SelectContent>
                {courses.map(c => (
                  <SelectItem key={c.id} value={c.id}>{c.name}{c.code ? ` (${c.code})` : ''}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </SheetHeader>

        {/* Live average banner */}
        <div className="px-5 py-3 border-b border-border bg-muted/30 flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Weighted average</span>
          <div className="flex items-center gap-3">
            {targetNum != null && (
              <span className="text-xs text-muted-foreground">target {targetNum}%</span>
            )}
            <span className={`text-2xl font-semibold tabular-nums ${avgColor(avg)}`} style={{ fontFamily: "'Lora', serif" }}>
              {avg !== null ? avg.toFixed(1) + '%' : '—'}
            </span>
          </div>
        </div>

        {/* Assessment rows */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {loading && (
            <div className="space-y-3 animate-pulse">
              {[1,2,3,4].map(i => <div key={i} className="h-12 bg-muted rounded-lg" />)}
            </div>
          )}

          {!loading && rows.length === 0 && (
            <p className="text-sm text-muted-foreground text-center py-8">
              No assessments found for this course.
            </p>
          )}

          {!loading && grouped.map(([type, typeRows]) => (
            <div key={type}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  {TYPE_LABEL[type]}
                </span>
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground">
                  {typeRows.reduce((acc, r) => acc + r.assessment.weight, 0)}% of total
                </span>
              </div>

              <div className="space-y-2">
                {typeRows.map(row => {
                  const globalIdx = rows.indexOf(row);
                  const p = pct(row.score, row.maxScore);
                  const pNum = p ? parseFloat(p) : null;
                  const scoreColor = pNum === null ? '' : pNum >= 75 ? 'text-green-600 dark:text-green-400' : pNum >= 50 ? 'text-amber-600' : 'text-red-500';

                  return (
                    <div key={row.assessment.id} className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{row.assessment.name}</p>
                        <p className="text-xs text-muted-foreground">{row.assessment.weight}% weight</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Input
                          type="number"
                          placeholder="Score"
                          value={row.score}
                          min={0}
                          onChange={e => handleScoreChange(globalIdx, 'score', e.target.value)}
                          className="w-[72px] h-9 text-center text-sm"
                        />
                        <span className="text-muted-foreground text-sm">/</span>
                        <Input
                          type="number"
                          placeholder="Max"
                          value={row.maxScore}
                          min={1}
                          onChange={e => handleScoreChange(globalIdx, 'maxScore', e.target.value)}
                          className="w-[60px] h-9 text-center text-sm"
                        />
                      </div>

                      <div className="w-14 text-right shrink-0">
                        <span className={`text-sm font-medium tabular-nums ${scoreColor}`}>
                          {p || '—'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-border flex items-center gap-3">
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
