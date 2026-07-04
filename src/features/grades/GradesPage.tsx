import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { Upload, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { extractPdfText } from '@/features/sources/sourcesApi';
import { popEvents } from '@/lib/popEvents';
import {
  Course,
  CourseDetail,
  listCourses,
  uploadCourseOutline,
  getCourse,
  recordMark,
} from './gradesApi';

// ── Upload flow ───────────────────────────────────────────────────────────────

function UploadView({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState<'method' | 'fill'>('method');
  const [content, setContent] = useState('');
  const [moduleName, setModuleName] = useState('');
  const [semester, setSemester] = useState('');
  const [lecturerName, setLecturerName] = useState('');
  const [targetGrade, setTargetGrade] = useState('50');
  const [submitting, setSubmitting] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let text: string;
      if (file.type === 'application/pdf' || file.name.endsWith('.pdf')) {
        text = await extractPdfText(file);
      } else {
        text = await file.text();
      }
      if (!text.trim()) throw new Error('No text found in file');
      setContent(text);
      setStep('fill');
    } catch (err) {
      toast({
        title: 'Could not read file',
        description: err instanceof Error ? err.message : 'Try copying and pasting the text instead',
        variant: 'destructive',
      });
    }
  };

  const submit = async () => {
    if (!moduleName.trim() || !content.trim()) return;
    setSubmitting(true);
    try {
      const result = await uploadCourseOutline({
        content,
        moduleName: moduleName.trim(),
        semester: semester.trim() || undefined,
        lecturerName: lecturerName.trim() || undefined,
        targetGrade: targetGrade ? Number(targetGrade) : undefined,
      });
      toast({
        title: `${result.courseName} imported`,
        description: `${result.assessmentsCreated} assessment${result.assessmentsCreated !== 1 ? 's' : ''} detected`,
      });
      onDone();
    } catch (err) {
      toast({ title: 'Import failed', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  if (step === 'method') {
    return (
      <div className="max-w-xl space-y-4">
        <h2 className="text-foreground font-medium">Import course outline</h2>
        <p className="text-sm text-muted-foreground">
          Paste or upload your course outline and we'll extract assessments, weights, and due dates automatically.
        </p>

        <button
          onClick={() => setStep('fill')}
          className="w-full flex items-center gap-4 px-5 py-4 rounded-xl border border-border hover:bg-muted/40 transition-colors text-left"
        >
          <FileText className="w-6 h-6 text-foreground/60 shrink-0" />
          <div>
            <p className="text-sm font-medium text-foreground">Paste outline</p>
            <p className="text-xs text-muted-foreground">Type or paste your syllabus text</p>
          </div>
        </button>

        <label className="w-full flex items-center gap-4 px-5 py-4 rounded-xl border border-border hover:bg-muted/40 transition-colors text-left cursor-pointer">
          <Upload className="w-6 h-6 text-foreground/60 shrink-0" />
          <div>
            <p className="text-sm font-medium text-foreground">Upload file</p>
            <p className="text-xs text-muted-foreground">PDF, .txt, .docx</p>
          </div>
          <input type="file" accept=".pdf,.txt,.doc,.docx" onChange={handleFile} className="hidden" />
        </label>

        <p className="text-xs text-muted-foreground">
          Include assessment names, weights (%), and due dates for best results.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-xl space-y-4">
      <button onClick={() => setStep('method')} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-2">
        <ChevronLeft className="w-4 h-4" /> Back
      </button>

      <div>
        <label className="text-sm text-muted-foreground">Course name *</label>
        <Input value={moduleName} onChange={e => setModuleName(e.target.value)} placeholder="e.g. Introduction to Calculus" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-sm text-muted-foreground">Lecturer (optional)</label>
          <Input value={lecturerName} onChange={e => setLecturerName(e.target.value)} placeholder="Dr. Smith" />
        </div>
        <div>
          <label className="text-sm text-muted-foreground">Semester (optional)</label>
          <Input value={semester} onChange={e => setSemester(e.target.value)} placeholder="Semester 1, 2026" />
        </div>
      </div>

      <div>
        <label className="text-sm text-muted-foreground">Target grade % (optional)</label>
        <Input type="number" value={targetGrade} onChange={e => setTargetGrade(e.target.value)} min={0} max={100} placeholder="50" />
      </div>

      <div>
        <label className="text-sm text-muted-foreground">Course outline / syllabus *</label>
        <Textarea
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder="Paste your course outline here. Include assessment names, weights, and due dates…"
          className="min-h-[200px] font-mono text-xs"
        />
      </div>

      <Button
        onClick={submit}
        disabled={!moduleName.trim() || !content.trim() || submitting}
        className="w-full rounded-full"
      >
        {submitting ? 'Importing…' : 'Import course'}
      </Button>
    </div>
  );
}

// ── Grade ring ────────────────────────────────────────────────────────────────

function GradeRing({ current, projected, target }: {
  current: number | null;
  projected: number | null;
  target: number;
}) {
  const SIZE = 220;
  const TRACK = 14;
  const R = (SIZE - TRACK) / 2;
  const CIRC = 2 * Math.PI * R;

  const pct = Math.min(current ?? 0, 100);
  const projPct = Math.min(projected ?? pct, 100);

  const color = pct >= 75 ? '#22c55e'
    : pct >= 65           ? '#84cc16'
    : pct >= 50           ? '#f59e0b'
    :                       '#ef4444';

  const tier = current == null ? 'No marks yet'
    : pct >= 75            ? 'Distinction'
    : pct >= 65            ? 'Merit'
    : pct >= 50            ? 'Pass'
    :                        'Fail';

  const targetAngle = (target / 100) * 2 * Math.PI - Math.PI / 2;
  const tx = SIZE / 2 + R * Math.cos(targetAngle);
  const ty = SIZE / 2 + R * Math.sin(targetAngle);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ width: SIZE, height: SIZE }}>
        <svg width={SIZE} height={SIZE}>
          {/* Track */}
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none"
            stroke="hsl(var(--border))" strokeWidth={TRACK} />

          {/* Projected arc (faint) */}
          {projected != null && projPct > pct && (
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none"
              stroke={color} strokeWidth={TRACK} strokeOpacity={0.2}
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC - (projPct / 100) * CIRC}
              strokeLinecap="round"
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(.4,0,.2,1)' }}
            />
          )}

          {/* Current arc */}
          <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none"
            stroke={pct > 0 ? color : 'transparent'}
            strokeWidth={TRACK}
            strokeDasharray={CIRC}
            strokeDashoffset={CIRC - (pct / 100) * CIRC}
            strokeLinecap="round"
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(.4,0,.2,1), stroke 0.4s ease' }}
          />

          {/* Target dot */}
          <circle cx={tx} cy={ty} r={5}
            fill="hsl(var(--background))" stroke="hsl(var(--foreground))" strokeWidth={2} />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span style={{ fontFamily: "'Geist', sans-serif", fontSize: '46px', fontWeight: 600, lineHeight: 1, color: current != null ? color : 'hsl(var(--muted-foreground))' }}>
            {current != null ? current.toFixed(1) : '—'}
          </span>
          {current != null && (
            <span className="text-muted-foreground" style={{ fontSize: '15px' }}>%</span>
          )}
          <span className="text-muted-foreground mt-1" style={{ fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 500 }}>
            {tier}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="block w-3 h-[3px] rounded-full" style={{ backgroundColor: color }} />
          Current
        </span>
        {projected != null && projPct > pct && (
          <span className="flex items-center gap-1.5">
            <span className="block w-3 h-[3px] rounded-full opacity-40" style={{ backgroundColor: color }} />
            Projected
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span className="block w-2 h-2 rounded-full border border-foreground bg-background" />
          Target ({target}%)
        </span>
      </div>
    </div>
  );
}

// ── Course detail ─────────────────────────────────────────────────────────────

function CourseDetailView({ courseId, onBack }: { courseId: string; onBack: () => void }) {
  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const GRADE_MESSAGES_IMPROVING = [
    "Your average is climbing. Keep stacking those marks.",
    "Progress! Every assessment gets you closer.",
    "That's the momentum — keep it going.",
    "You're building something real here.",
  ];

  const GRADE_MESSAGES_NEUTRAL = [
    "Mark saved! Your grade is taking shape.",
    "Keep going — every mark tells a story.",
    "You're putting in the work. That matters.",
    "Great consistency. Keep showing up.",
  ];

  const GRADE_MESSAGES_BELOW_TARGET = [
    "Still plenty of room to turn it around. You've got this.",
    "Every assessment is another chance. Stay focused.",
    "Progress takes time. You're still in the game.",
    "Keep going — one mark at a time.",
  ];

  const pick = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

  const load = async (): Promise<CourseDetail | null> => {
    setLoading(true);
    try {
      const d = await getCourse(courseId);
      setDetail(d);
      return d;
    } catch (err) {
      toast({ title: 'Failed to load course', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
      return null;
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [courseId]);

  const saveMark = async (assessmentId: string) => {
    const score = draftScores[assessmentId];
    if (score == null || score === '') return;
    const prevProjected = detail?.grades.projectedFinalGrade ?? null;
    const prevAverage = detail?.grades.currentAverage ?? null;
    const courseTarget = Number(detail?.course.targetGrade) || 50;
    setSaving(assessmentId);
    try {
      await recordMark(courseId, assessmentId, Number(score));
      setDraftScores(prev => ({ ...prev, [assessmentId]: '' }));
      const newDetail = await load();
      const newProjected = newDetail?.grades.projectedFinalGrade ?? null;
      const newAverage = newDetail?.grades.currentAverage ?? null;

      if (prevAverage == null && newAverage != null) {
        popEvents.emit({ emoji: '📊', headline: 'First mark in!', message: "The journey has begun. Keep adding marks as you get them.", color: '#22c55e' });
      } else if (newProjected != null && prevProjected != null && newProjected >= courseTarget && prevProjected < courseTarget) {
        popEvents.emit({ emoji: '🎯', headline: 'Target reached!', message: "Your dedication is showing. Keep this up.", color: '#22c55e', duration: 5000 });
      } else if (newProjected != null && prevProjected != null && newProjected > prevProjected + 0.5) {
        popEvents.emit({ emoji: '📈', headline: 'Climbing up!', message: pick(GRADE_MESSAGES_IMPROVING), color: '#22c55e' });
      } else if (newProjected != null && courseTarget != null && newProjected < courseTarget) {
        popEvents.emit({ emoji: '💪', headline: 'Mark saved!', message: pick(GRADE_MESSAGES_BELOW_TARGET), color: '#f59e0b' });
      } else {
        popEvents.emit({ emoji: '✅', headline: 'Mark saved!', message: pick(GRADE_MESSAGES_NEUTRAL), color: '#22c55e' });
      }
    } catch (err) {
      toast({ title: 'Failed to save mark', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    } finally {
      setSaving(null);
    }
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading…</p>;
  if (!detail) return null;

  const { course, grades } = detail;
  const breakdown = grades.assessmentBreakdown ?? [];
  const target = Number(course.targetGrade) || 50;
  const projected = grades.projectedFinalGrade ?? 0;

  return (
    <div className="max-w-3xl">
      <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors mb-5">
        <ChevronLeft className="w-4 h-4" /> All courses
      </button>

      <div className="mb-6">
        <h2 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '26px', fontWeight: 500 }}>
          {course.name}
        </h2>
        {course.lecturerName && <p className="text-sm text-muted-foreground">{course.lecturerName}</p>}
        {course.semester && <p className="text-xs text-muted-foreground">{course.semester}</p>}
      </div>

      {/* Grade ring */}
      <div className="flex justify-center mb-5">
        <GradeRing
          current={grades.currentAverage ?? null}
          projected={grades.projectedFinalGrade ?? null}
          target={target}
        />
      </div>

      {/* Condensed stats */}
      <div className="grid grid-cols-3 gap-2 mb-6">
        {[
          {
            label: 'Projected final',
            value: grades.projectedFinalGrade != null ? `${grades.projectedFinalGrade.toFixed(1)}%` : '—',
            color: grades.projectedFinalGrade != null
              ? (projected >= target ? '#22c55e' : '#ef4444')
              : undefined,
          },
          {
            label: 'Remaining weight',
            value: grades.remainingWeight != null ? `${grades.remainingWeight.toFixed(0)}%` : '—',
            color: undefined,
          },
          {
            label: 'Target',
            value: `${target}%`,
            color: undefined,
          },
        ].map(s => (
          <div key={s.label} className="text-center px-3 py-3 rounded-xl border border-border bg-muted/20">
            <p className="text-xl font-semibold" style={{ color: s.color }}>{s.value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Assessment table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/30">
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Assessment</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Weight</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Mark</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Contribution</th>
                <th className="text-left px-4 py-3 text-muted-foreground font-medium">Enter score</th>
              </tr>
            </thead>
            <tbody>
              {breakdown.map(a => (
                <tr key={a.id} className="border-b border-border last:border-0 hover:bg-muted/20 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">{a.name}</p>
                    <p className="text-xs text-muted-foreground uppercase tracking-wide">{a.assessmentType}</p>
                  </td>
                  <td className="px-4 py-3 text-foreground">{a.weight}%</td>
                  <td className="px-4 py-3">
                    {a.marksPercentage != null
                      ? <span className="font-medium text-foreground">{a.marksPercentage.toFixed(1)}%</span>
                      : <span className="text-muted-foreground">Pending</span>}
                  </td>
                  <td className="px-4 py-3">
                    {a.contributionToGrade != null
                      ? <span className="text-foreground">+{a.contributionToGrade.toFixed(1)}%</span>
                      : <span className="text-muted-foreground">—</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={0}
                        max={100}
                        placeholder="Score"
                        value={draftScores[a.id] ?? ''}
                        onChange={e => setDraftScores(prev => ({ ...prev, [a.id]: e.target.value }))}
                        className="w-24 h-8 text-sm"
                      />
                      <Button
                        size="sm"
                        onClick={() => saveMark(a.id)}
                        disabled={saving === a.id || !draftScores[a.id]}
                        className="h-8 text-xs"
                      >
                        {saving === a.id ? '…' : 'Save'}
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ── Course list ───────────────────────────────────────────────────────────────

function CourseListView({ courses, onSelect, onImport }: {
  courses: Course[];
  onSelect: (id: string) => void;
  onImport: () => void;
}) {
  return (
    <div className="max-w-2xl">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-foreground font-medium">My courses</h2>
        <Button variant="secondary" size="sm" onClick={onImport}>
          + Import outline
        </Button>
      </div>
      <div className="space-y-2">
        {courses.map(c => (
          <button
            key={c.id}
            onClick={() => onSelect(c.id)}
            className="w-full text-left px-5 py-4 rounded-xl border border-border hover:bg-muted/40 transition-colors flex items-center justify-between"
          >
            <div>
              <p className="text-sm font-medium text-foreground">{c.name}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {[c.lecturerName, c.semester].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {c.currentAverage != null && c.currentAverage > 0 && (
                <span className="text-sm font-medium text-foreground">{Number(c.currentAverage).toFixed(1)}%</span>
              )}
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const GradesPage = ({ embedded = false }: { embedded?: boolean }) => {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'import' | 'detail'>('list');
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  const loadCourses = async () => {
    setLoading(true);
    try {
      const data = await listCourses();
      setCourses(data);
    } catch (err) {
      toast({ title: 'Could not load courses', description: err instanceof Error ? err.message : 'Try refreshing', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadCourses(); }, []);

  const goToCourse = (id: string) => { setSelectedCourseId(id); setView('detail'); };
  const goToImport = () => setView('import');
  const goToList = () => { setView('list'); setSelectedCourseId(null); void loadCourses(); };

  const wrapClass = embedded ? 'h-full flex flex-col' : 'bg-background';
  const innerClass = embedded
    ? 'flex-1 min-h-0 flex flex-col overflow-y-auto px-6 py-5'
    : 'px-4 py-5 sm:px-6 sm:py-8 max-w-4xl sm:mx-auto';

  return (
    <div className={wrapClass}>
      <div className={innerClass}>
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>
            Grade Intelligence
          </h1>
          <p className="text-muted-foreground text-sm">Import your course outline to track assessments and forecast your final grade.</p>
        </div>

        {loading ? (
          <p className="text-muted-foreground text-sm">Loading…</p>
        ) : view === 'import' ? (
          <UploadView onDone={goToList} />
        ) : view === 'detail' && selectedCourseId ? (
          <CourseDetailView courseId={selectedCourseId} onBack={goToList} />
        ) : courses.length === 0 ? (
          <UploadView onDone={goToList} />
        ) : (
          <CourseListView courses={courses} onSelect={goToCourse} onImport={goToImport} />
        )}
      </div>
    </div>
  );
};

export default GradesPage;
