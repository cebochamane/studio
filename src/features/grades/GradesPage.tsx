import { useEffect, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { Upload, FileText, ChevronLeft, ChevronRight } from 'lucide-react';
import { extractPdfText } from '@/features/sources/sourcesApi';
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

// ── Course detail ─────────────────────────────────────────────────────────────

function CourseDetailView({ courseId, onBack }: { courseId: string; onBack: () => void }) {
  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const d = await getCourse(courseId);
      setDetail(d);
    } catch (err) {
      toast({ title: 'Failed to load course', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [courseId]);

  const saveMark = async (assessmentId: string) => {
    const score = draftScores[assessmentId];
    if (score == null || score === '') return;
    setSaving(assessmentId);
    try {
      await recordMark(courseId, assessmentId, Number(score));
      setDraftScores(prev => ({ ...prev, [assessmentId]: '' }));
      toast({ title: 'Mark saved' });
      await load();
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

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Current avg', value: grades.currentAverage != null ? `${grades.currentAverage.toFixed(1)}%` : '—' },
          { label: 'Projected final', value: grades.projectedFinalGrade != null ? `${grades.projectedFinalGrade.toFixed(1)}%` : '—', highlight: projected >= target ? 'green' : 'red' },
          { label: 'Remaining weight', value: grades.remainingWeight != null ? `${grades.remainingWeight.toFixed(0)}%` : '—' },
          { label: 'Target', value: `${target}%` },
        ].map(s => (
          <Card key={s.label} className="p-4">
            <p className={`text-2xl font-bold ${s.highlight === 'green' ? 'text-green-600 dark:text-green-400' : s.highlight === 'red' ? 'text-red-500' : 'text-foreground'}`}>
              {s.value}
            </p>
            <p className="text-xs text-muted-foreground">{s.label}</p>
          </Card>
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
