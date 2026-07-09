import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import gsap from 'gsap';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { Upload, FileText, ChevronLeft, ChevronRight, Search, Users, Trash2 } from 'lucide-react';
import { extractPdfText, extractDocxText } from '@/features/sources/sourcesApi';
import { popEvents } from '@/lib/popEvents';
import { useAuth } from '@/contexts/AuthContext';
import {
  Course,
  CourseDetail,
  SharedOutline,
  listCourses,
  uploadCourseOutline,
  getCourse,
  recordMark,
  deleteCourse,
  searchSharedOutlines,
  useSharedOutline,
  contributeOutline,
  getSharedOutlineSuggestions,
} from './gradesApi';
import GradeRing from './GradeRing';

// ── Autocomplete input ────────────────────────────────────────────────────────

function AutocompleteInput({ label, placeholder, value, onChange, suggestions, onSelectSuggestion, renderSuggestion }: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
  suggestions: string[];
  onSelectSuggestion: (v: string) => void;
  renderSuggestion?: (v: string) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(suggestions.length > 0);
    setActiveIdx(-1);
  }, [suggestions]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const pick = (v: string) => {
    onSelectSuggestion(v);
    setOpen(false);
    setActiveIdx(-1);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActiveIdx(i => Math.min(i + 1, suggestions.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActiveIdx(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && activeIdx >= 0) { e.preventDefault(); pick(suggestions[activeIdx]); }
    else if (e.key === 'Escape') { setOpen(false); }
  };

  return (
    <div ref={containerRef} className="relative">
      <label className="text-xs text-muted-foreground block mb-1">{label}</label>
      <Input
        placeholder={placeholder}
        value={value}
        onChange={e => { onChange(e.target.value); }}
        onFocus={() => { if (suggestions.length > 0) setOpen(true); }}
        onKeyDown={onKeyDown}
        autoComplete="off"
      />
      {open && (
        <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-background border border-border rounded-xl shadow-lg overflow-hidden">
          {suggestions.map((s, i) => (
            <button
              key={s}
              type="button"
              onMouseDown={() => pick(s)}
              className={`w-full text-left px-4 py-2.5 text-sm transition-colors flex items-center gap-2 ${i === activeIdx ? 'bg-muted' : 'hover:bg-muted/60'}`}
            >
              <Search className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
              {renderSuggestion ? renderSuggestion(s) : <span className="text-foreground">{s}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Community search step ─────────────────────────────────────────────────────

function CommunitySearchView({ onDone, onUploadInstead }: {
  onDone: () => void;
  onUploadInstead: (prefill: { university: string; courseCode: string }) => void;
}) {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  const [university, setUniversity] = useState(user?.university || '');
  const [courseCode, setCourseCode] = useState('');
  const [uniSuggestions, setUniSuggestions] = useState<string[]>([]);
  const [codeSuggestions, setCodeSuggestions] = useState<string[]>([]);
  const [results, setResults] = useState<SharedOutline[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);
  const uniDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const codeDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fetchUniSuggestions = useCallback((q: string) => {
    if (uniDebounce.current) clearTimeout(uniDebounce.current);
    if (q.length < 2) { setUniSuggestions([]); return; }
    uniDebounce.current = setTimeout(async () => {
      const data = await getSharedOutlineSuggestions({ field: 'university', q });
      setUniSuggestions(data.map(d => d.university || '').filter(Boolean));
    }, 200);
  }, []);

  const fetchCodeSuggestions = useCallback((q: string, uni: string) => {
    if (codeDebounce.current) clearTimeout(codeDebounce.current);
    if (q.length < 1) { setCodeSuggestions([]); return; }
    codeDebounce.current = setTimeout(async () => {
      const data = await getSharedOutlineSuggestions({ field: 'courseCode', q, university: uni || undefined });
      setCodeSuggestions(data.map(d => [d.courseCode, d.courseName].filter(Boolean).join(' — ')));
    }, 200);
  }, []);

  const search = async () => {
    if (!university.trim() && !courseCode.trim()) return;
    setSearching(true);
    setUniSuggestions([]);
    setCodeSuggestions([]);
    try {
      const data = await searchSharedOutlines({
        university: university.trim() || undefined,
        courseCode: courseCode.trim().split(' — ')[0] || undefined,
      });
      setResults(data);
    } catch {
      setResults([]);
    } finally {
      setSearching(false);
    }
  };

  const add = async (outline: SharedOutline) => {
    setAdding(outline.id);
    try {
      const result = await useSharedOutline(outline.id);
      toast({
        title: `${result.courseName} added`,
        description: `${result.assessmentsCreated} assessment${result.assessmentsCreated !== 1 ? 's' : ''} loaded from community library`,
      });
      onDone();
    } catch (err) {
      toast({ title: `Failed to add ${isHighSchool ? 'subject' : 'course'}`, description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
    } finally {
      setAdding(null);
    }
  };

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h2 className="text-foreground font-medium text-lg mb-1">{isHighSchool ? 'Find your subject' : 'Find your course'}</h2>
        <p className="text-sm text-muted-foreground">{isHighSchool ? 'Search the community library — if your subject plan is already there, add it in one click.' : 'Search the community library — if your course is already there, add it in one click.'}</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AutocompleteInput
          label={isHighSchool ? 'School' : 'University'}
          placeholder={isHighSchool ? 'e.g. Westville High School' : 'e.g. University of Johannesburg'}
          value={university}
          onChange={v => { setUniversity(v); fetchUniSuggestions(v); }}
          suggestions={uniSuggestions}
          onSelectSuggestion={v => { setUniversity(v); setUniSuggestions([]); }}
        />
        <AutocompleteInput
          label={isHighSchool ? 'Subject name' : 'Course code or name'}
          placeholder={isHighSchool ? 'e.g. Physical Sciences' : 'e.g. CSC1010'}
          value={courseCode}
          onChange={v => { setCourseCode(v); fetchCodeSuggestions(v, university); }}
          suggestions={codeSuggestions}
          onSelectSuggestion={v => { setCourseCode(v.split(' — ')[0]); setCodeSuggestions([]); }}
          renderSuggestion={v => {
            const [code, name] = v.split(' — ');
            return <><span className="font-medium text-foreground">{code}</span>{name && <span className="text-muted-foreground ml-1">— {name}</span>}</>;
          }}
        />
      </div>

      <Button
        onClick={() => void search()}
        disabled={searching || (!university.trim() && !courseCode.trim())}
        className="w-full rounded-full gap-2"
      >
        <Search className="w-4 h-4" />
        {searching ? 'Searching…' : 'Search community library'}
      </Button>

      {results !== null && (
        results.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-5 py-8 text-center space-y-2">
            <p className="text-sm font-medium text-foreground">No outlines found for this course yet</p>
            <p className="text-xs text-muted-foreground">Be the first — upload yours and it'll appear here for other students at your university.</p>
            <div className="pt-2">
              <Button
                className="rounded-full gap-2"
                onClick={() => onUploadInstead({ university: university.trim(), courseCode: courseCode.trim().split(' — ')[0] })}
              >
                <Upload className="w-4 h-4" />
                Upload outline
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground flex items-center gap-1.5">
              <Users className="w-3 h-3" />
              {results.length} outline{results.length !== 1 ? 's' : ''} found
            </p>
            {results.map(outline => (
              <div key={outline.id} className="rounded-xl border border-border px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">{outline.courseName}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {outline.courseCode}
                    {outline.semester ? ` · ${outline.semester}` : ''}
                    {outline.assessmentsCount > 0 ? ` · ${outline.assessmentsCount} assessments` : ''}
                    {outline.usageCount > 0 ? ` · ${outline.usageCount} student${outline.usageCount !== 1 ? 's' : ''} using this` : ''}
                  </p>
                  <p className="text-xs text-muted-foreground">{outline.university}</p>
                </div>
                <Button size="sm" disabled={adding === outline.id} onClick={() => void add(outline)} className="shrink-0">
                  {adding === outline.id ? '…' : 'Add'}
                </Button>
              </div>
            ))}
          </div>
        )
      )}

    </div>
  );
}

// ── Upload flow ───────────────────────────────────────────────────────────────

// ── Client-side field detection from outline text ─────────────────────────────

const KNOWN_UNIS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /university of cape town|\buct\b/i,               name: 'University of Cape Town' },
  { pattern: /witwatersrand|\bwits\b/i,                        name: 'University of the Witwatersrand' },
  { pattern: /stellenbosch/i,                                  name: 'Stellenbosch University' },
  { pattern: /university of pretoria|\bup\b/i,                 name: 'University of Pretoria' },
  { pattern: /kwazulu.natal|\bukzn\b/i,                        name: 'University of KwaZulu-Natal' },
  { pattern: /nelson mandela|\bnmu\b/i,                        name: 'Nelson Mandela University' },
  { pattern: /university of johannesburg|\buj\b/i,             name: 'University of Johannesburg' },
  { pattern: /rhodes university/i,                             name: 'Rhodes University' },
  { pattern: /north.west university|\bnwu\b/i,                 name: 'North-West University' },
  { pattern: /university of south africa|\bunisa\b/i,          name: 'University of South Africa' },
  { pattern: /western cape|\buwc\b/i,                          name: 'University of the Western Cape' },
  { pattern: /cape peninsula|\bcput\b/i,                       name: 'Cape Peninsula University of Technology' },
  { pattern: /tshwane|\btut\b/i,                               name: 'Tshwane University of Technology' },
  { pattern: /durban.*technology|\bdut\b/i,                    name: 'Durban University of Technology' },
  { pattern: /vaal.*technology|\bvut\b/i,                      name: 'Vaal University of Technology' },
  { pattern: /university of zululand|\bunizulu\b/i,            name: 'University of Zululand' },
  { pattern: /university of limpopo|\bul\b/i,                  name: 'University of Limpopo' },
  { pattern: /university of fort hare|\bufh\b/i,               name: 'University of Fort Hare' },
  { pattern: /university of venda|\buniven\b/i,                name: 'University of Venda' },
  { pattern: /walter sisulu|\bwsu\b/i,                         name: 'Walter Sisulu University' },
  { pattern: /mangosuthu|\bmut\b/i,                            name: 'Mangosuthu University of Technology' },
  { pattern: /central university of technology|\bcut\b/i,      name: 'Central University of Technology' },
  { pattern: /sefako makgatho|\bsmu\b/i,                       name: 'Sefako Makgatho Health Sciences University' },
];

function parseFieldsFromText(text: string): {
  courseName: string;
  courseCode: string;
  lecturerName: string;
  semester: string;
  university: string;
} {
  const out = { courseName: '', courseCode: '', lecturerName: '', semester: '', university: '' };
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);

  // Course code — SA pattern: 2-4 letters + 3-4 digits + optional letter (e.g. CSC3002F, MATH1010)
  const codeMatch = text.match(/\b([A-Z]{2,4}\s*\d{3,4}[A-Z]?)\b/);
  if (codeMatch) out.courseCode = codeMatch[1].replace(/\s+/, '');

  // Course name — look for explicit labels first, then fall back to first long non-code line
  const nameLabel = text.match(/(?:course|module|subject|paper)\s*(?:name|title)?[\s:]+([^\n\r]{4,120})/i);
  if (nameLabel) {
    out.courseName = nameLabel[1].trim().replace(/\s*\([^)]*\)\s*$/, '').trim();
  } else {
    // First line that's reasonably long and isn't just a code or number
    const candidate = lines.find(l => l.length > 8 && l.length < 100 && !/^\d+$/.test(l) && !/^[A-Z]{2,4}\d/.test(l));
    if (candidate) out.courseName = candidate;
  }

  // Lecturer
  const lecturerMatch = text.match(/(?:lecturer|instructor|coordinator|professor|convenor|dr\.?|prof\.?)[:\s]+([A-Z][^\n\r,]{2,60})/i);
  if (lecturerMatch) out.lecturerName = lecturerMatch[1].trim();

  // Semester — e.g. "Semester 1, 2026", "First Semester 2026", "S1 2026", "Sem 2"
  const semMatch = text.match(/(?:semester|sem|term|s[12])\s*[:\s]?\s*([12](?:[,\s]+\d{4})?|(?:first|second|1st|2nd)(?:[,\s]+\d{4})?)/i);
  if (semMatch) {
    const raw = semMatch[0].trim();
    const year = text.match(/20\d{2}/)?.[0];
    out.semester = year && !raw.includes(year) ? `${raw}, ${year}` : raw;
  }

  // University — scan the whole text for known names
  for (const { pattern, name } of KNOWN_UNIS) {
    if (pattern.test(text)) { out.university = name; break; }
  }

  return out;
}

function UploadView({ onDone, prefill }: { onDone: () => void; prefill?: { university: string; courseCode: string } }) {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  const [step, setStep] = useState<'method' | 'fill'>(prefill ? 'fill' : 'method');
  const [content, setContent] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const [moduleName, setModuleName] = useState('');
  const [courseCode, setCourseCode] = useState(prefill?.courseCode || '');
  const [university, setUniversity] = useState(prefill?.university || user?.university || '');
  const [semester, setSemester] = useState('');
  const [lecturerName, setLecturerName] = useState('');
  const [targetGrade, setTargetGrade] = useState('50');
  const [shareWithCommunity, setShareWithCommunity] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isDocx = file.name.endsWith('.docx') || file.name.endsWith('.doc') ||
      file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      file.type === 'application/msword';
    const isPdf = file.name.endsWith('.pdf') || file.type === 'application/pdf';
    try {
      let text: string;
      if (isPdf) {
        text = await extractPdfText(file);
      } else if (isDocx) {
        text = await extractDocxText(file);
      } else {
        text = await file.text();
      }
      if (!text.trim()) throw new Error('No text found in file');
      setContent(text);
      setSelectedFileName(file.name);
      const detected = parseFieldsFromText(text);
      if (detected.courseName) setModuleName(detected.courseName);
      else if (!moduleName) setModuleName(file.name.replace(/\.[^.]+$/, '').replace(/[-_]/g, ' '));
      if (detected.courseCode && !prefill?.courseCode) setCourseCode(detected.courseCode);
      if (detected.lecturerName) setLecturerName(detected.lecturerName);
      if (detected.semester) setSemester(detected.semester);
      if (detected.university && !prefill?.university && !user?.university) setUniversity(detected.university);
      setStep('fill');
    } catch (err) {
      toast({
        title: 'Could not read file',
        description: err instanceof Error ? err.message : 'Try copying and pasting the text instead',
        variant: 'destructive',
      });
    }
    e.target.value = '';
  };

  const submit = async () => {
    if (!content.trim()) return;
    setSubmitting(true);
    try {
      const result = await uploadCourseOutline({
        content,
        moduleName: moduleName.trim() || 'Course',
        courseCode: courseCode.trim() || undefined,
        university: university.trim() || undefined,
        semester: semester.trim() || undefined,
        lecturerName: lecturerName.trim() || undefined,
        targetGrade: targetGrade ? Number(targetGrade) : undefined,
      });

      // Contribute to community library if user opted in
      let sharedOk = false;
      if (shareWithCommunity) {
        if (!university.trim() || !courseCode.trim()) {
          toast({
            title: 'Not shared with community',
            description: `Fill in ${!university.trim() ? 'university' : 'course code'} under "Review detected details" to share with other students.`,
          });
        } else {
          try {
            await contributeOutline({
              university: university.trim(),
              courseCode: courseCode.trim().toUpperCase(),
              courseName: result.courseName,
              semester: semester.trim() || undefined,
              content,
            });
            sharedOk = true;
          } catch (err) {
            toast({
              title: 'Could not share with community',
              description: err instanceof Error ? err.message : 'Your course was imported but not added to the library.',
            });
          }
        }
      }

      toast({
        title: `${result.courseName} imported`,
        description: `${result.assessmentsCreated} assessment${result.assessmentsCreated !== 1 ? 's' : ''} detected${sharedOk ? ' · shared with community' : ''}`,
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
        <h2 className="text-foreground font-medium">{isHighSchool ? 'Add subject plan' : 'Import course outline'}</h2>
        <p className="text-sm text-muted-foreground">
          Paste or upload your {isHighSchool ? 'subject plan or year plan' : 'course outline'} and we'll extract assessments, weights, and due dates automatically.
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
          <div className="min-w-0">
            <p className="text-sm font-medium text-foreground">Upload file</p>
            <p className="text-xs text-muted-foreground truncate">PDF, Word (.docx), or plain text</p>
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
      {!prefill && (
        <div className="flex items-center gap-3 mb-2">
          <button onClick={() => setStep('method')} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ChevronLeft className="w-4 h-4" /> Back
          </button>
          {selectedFileName && (
            <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full truncate max-w-[200px]">
              {selectedFileName}
            </span>
          )}
        </div>
      )}

      {/* Target grade — only field user must set */}
      <div className="rounded-xl border border-border bg-muted/30 px-4 py-4 space-y-1">
        <label className="text-sm font-medium text-foreground">What's your target grade?</label>
        <p className="text-xs text-muted-foreground mb-2">Everything else is detected from your document.</p>
        <div className="flex items-center gap-2">
          <Input
            type="number"
            value={targetGrade}
            onChange={e => setTargetGrade(e.target.value)}
            min={0} max={100}
            placeholder="e.g. 65"
            className="w-28"
          />
          <span className="text-sm text-muted-foreground">%</span>
        </div>
      </div>

      {/* Auto-detected fields — editable but not prominent */}
      <details className="group">
        <summary className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer hover:text-foreground transition-colors list-none select-none">
          <span className="underline underline-offset-2">Review detected details</span>
          <span className="text-muted-foreground/50 group-open:rotate-180 transition-transform">▾</span>
        </summary>
        <div className="mt-3 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">{isHighSchool ? 'Subject name' : 'Course name'}</label>
              <Input value={moduleName} onChange={e => setModuleName(e.target.value)} placeholder={isHighSchool ? 'e.g. Physical Sciences' : 'e.g. Introduction to Calculus'} className="text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">{isHighSchool ? 'Subject code' : 'Course code'}</label>
              <Input value={courseCode} onChange={e => setCourseCode(e.target.value)} placeholder={isHighSchool ? 'e.g. PHSC' : 'e.g. MTH1010'} className="text-sm" />
            </div>
          </div>
          <div>
            <label className="text-xs text-muted-foreground">{isHighSchool ? 'School' : 'University'}</label>
            <Input value={university} onChange={e => setUniversity(e.target.value)} placeholder={isHighSchool ? 'e.g. Westville High School' : 'e.g. University of Johannesburg'} className="text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">{isHighSchool ? 'Teacher' : 'Lecturer'}</label>
              <Input value={lecturerName} onChange={e => setLecturerName(e.target.value)} placeholder={isHighSchool ? 'Ms. Dlamini' : 'Dr. Smith'} className="text-sm" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">{isHighSchool ? 'Term' : 'Semester'}</label>
              <Input value={semester} onChange={e => setSemester(e.target.value)} placeholder={isHighSchool ? 'Term 1, 2026' : 'Semester 1, 2026'} className="text-sm" />
            </div>
          </div>
        </div>
      </details>

      <div className="space-y-2">
        <label className="text-sm text-muted-foreground">{isHighSchool ? 'Subject plan / syllabus *' : 'Course outline / syllabus *'}</label>
        <label className="flex items-center justify-center gap-2 w-full px-4 py-3 rounded-xl border border-dashed border-border hover:bg-muted/40 transition-colors cursor-pointer text-sm text-muted-foreground hover:text-foreground">
          <Upload className="w-4 h-4 shrink-0" />
          {selectedFileName ? (
            <span className="truncate max-w-xs font-medium text-foreground">{selectedFileName}</span>
          ) : (
            <span>Upload PDF or Word doc (.pdf, .docx, .doc)</span>
          )}
          <input type="file" accept=".pdf,.txt,.doc,.docx" onChange={handleFile} className="hidden" />
        </label>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <div className="flex-1 h-px bg-border" />
          <span>or paste below</span>
          <div className="flex-1 h-px bg-border" />
        </div>
        <Textarea
          value={content}
          onChange={e => setContent(e.target.value)}
          placeholder={isHighSchool ? 'Paste your subject plan here. Include assessment names, weights, and due dates…' : 'Paste your course outline here. Include assessment names, weights, and due dates…'}
          className="min-h-[160px] font-mono text-xs"
        />
      </div>

      {/* Share toggle */}
      {university.trim() && (
        <label className="flex items-start gap-3 cursor-pointer rounded-xl border border-border px-4 py-3 hover:bg-muted/30 transition-colors">
          <input
            type="checkbox"
            checked={shareWithCommunity}
            onChange={e => setShareWithCommunity(e.target.checked)}
            className="mt-0.5 accent-foreground"
          />
          <div>
            <p className="text-sm text-foreground font-medium">Share with students at {university.trim()}</p>
            <p className="text-xs text-muted-foreground mt-0.5">Other students doing this course can find and use your outline without re-uploading.</p>
          </div>
        </label>
      )}

      <Button
        onClick={() => void submit()}
        disabled={!moduleName.trim() || !content.trim() || submitting}
        className="w-full rounded-full"
      >
        {submitting ? 'Importing…' : isHighSchool ? 'Add subject' : 'Import course'}
      </Button>
    </div>
  );
}


// ── Course detail ─────────────────────────────────────────────────────────────

function CourseDetailView({ courseId, onBack }: { courseId: string; onBack: () => void }) {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  const [detail, setDetail] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [draftScores, setDraftScores] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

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
      toast({ title: `Failed to load ${isHighSchool ? 'subject' : 'course'}`, description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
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

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteCourse(courseId);
      toast({ title: 'Course removed' });
      onBack();
    } catch (err) {
      toast({ title: 'Failed to delete', description: err instanceof Error ? err.message : 'Try again', variant: 'destructive' });
      setDeleting(false);
      setConfirmDelete(false);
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
      <div className="flex items-center justify-between mb-5">
        <button onClick={onBack} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft className="w-4 h-4" /> All {isHighSchool ? 'subjects' : 'courses'}
        </button>
        {confirmDelete ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Remove this {isHighSchool ? 'subject' : 'course'}?</span>
            <Button variant="destructive" size="sm" onClick={() => void handleDelete()} disabled={deleting}>
              {deleting ? 'Removing…' : 'Yes, remove'}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={deleting}>Cancel</Button>
          </div>
        ) : (
          <Button variant="outline" size="sm" onClick={() => setConfirmDelete(true)} className="gap-1.5 text-muted-foreground hover:text-destructive hover:border-destructive">
            <Trash2 className="w-3.5 h-3.5" /> Remove
          </Button>
        )}
      </div>

      <div className="mb-6">
        <h2 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '26px', fontWeight: 500 }}>
          {course.name || course.code || (isHighSchool ? 'Unnamed subject' : 'Unnamed course')}
        </h2>
        {(course.lecturerName?.trim().length ?? 0) > 1 && <p className="text-sm text-muted-foreground">{course.lecturerName}</p>}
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

// ── Cycling grade ring ────────────────────────────────────────────────────────

function GradesCycleRing({ courses, onSelect }: { courses: Course[]; onSelect: (id: string) => void }) {
  const slides = useMemo(() => {
    const valid = courses.filter(c => (c.currentAverage ?? 0) > 0);
    const avg = valid.length > 0
      ? valid.reduce((s, c) => s + (c.currentAverage ?? 0), 0) / valid.length
      : null;
    return [
      {
        key: 'avg',
        label: 'Average',
        sublabel: `${courses.length} subject${courses.length !== 1 ? 's' : ''}`,
        current: avg,
        target: 75,
        courseId: null as string | null,
      },
      ...courses.map(c => ({
        key: c.id,
        label: c.code || c.name.split(' ').slice(0, 2).join(' '),
        sublabel: c.name,
        current: c.currentAverage ?? null,
        target: Number(c.targetGrade) || 75,
        courseId: c.id,
      })),
    ];
  }, [courses]);

  const [idx, setIdx] = useState(0);
  const idxRef = useRef(0);
  const wrapRef = useRef<HTMLDivElement>(null);
  const slide = slides[idx];

  const goTo = useCallback((next: number) => {
    const el = wrapRef.current;
    if (!el) { idxRef.current = next; setIdx(next); return; }
    gsap.to(el, {
      opacity: 0, y: -10, duration: 0.28, ease: 'power2.in',
      onComplete: () => {
        idxRef.current = next;
        setIdx(next);
        gsap.fromTo(el, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.38, ease: 'power2.out' });
      },
    });
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      goTo((idxRef.current + 1) % slides.length);
    }, 3800);
    return () => clearInterval(id);
  }, [goTo, slides.length]);

  const color = slide.current == null ? 'hsl(var(--muted-foreground))'
    : slide.current >= 75 ? '#22c55e'
    : slide.current >= 65 ? '#84cc16'
    : slide.current >= 50 ? '#f59e0b'
    : '#ef4444';

  const SIZE = 200;
  const TRACK = 12;
  const R = (SIZE - TRACK) / 2;
  const CIRC = 2 * Math.PI * R;
  const pct = Math.min(slide.current ?? 0, 100);
  const targetAngle = (slide.target / 100) * 2 * Math.PI - Math.PI / 2;
  const tx = SIZE / 2 + R * Math.cos(targetAngle);
  const ty = SIZE / 2 + R * Math.sin(targetAngle);

  return (
    <div className="flex flex-col items-center py-4 select-none">
      <div ref={wrapRef}>
        {/* Label above ring */}
        <div className="text-center mb-3">
          <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">{slide.label}</p>
          {slide.key !== 'avg' && (
            <p className="text-xs text-muted-foreground/60 truncate max-w-[180px] mx-auto">{slide.sublabel}</p>
          )}
        </div>

        {/* Ring */}
        <div
          className="relative cursor-pointer"
          style={{ width: SIZE, height: SIZE }}
          onClick={() => slide.courseId ? onSelect(slide.courseId) : undefined}
        >
          <svg width={SIZE} height={SIZE}>
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none"
              stroke="hsl(var(--border))" strokeWidth={TRACK} />
            <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none"
              stroke={pct > 0 ? color : 'transparent'}
              strokeWidth={TRACK}
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC - (pct / 100) * CIRC}
              strokeLinecap="round"
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
              style={{ transition: 'stroke-dashoffset 0.7s cubic-bezier(.4,0,.2,1), stroke 0.4s ease' }}
            />
            <circle cx={tx} cy={ty} r={4}
              fill="hsl(var(--background))" stroke="hsl(var(--foreground))" strokeWidth={2} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span style={{ fontFamily: "'Geist', sans-serif", fontSize: '40px', fontWeight: 600, lineHeight: 1, color: slide.current != null ? color : 'hsl(var(--muted-foreground))' }}>
              {slide.current != null ? slide.current.toFixed(1) : '—'}
            </span>
            {slide.current != null && (
              <span className="text-muted-foreground" style={{ fontSize: '14px' }}>%</span>
            )}
            {slide.courseId && (
              <span className="text-xs text-muted-foreground mt-1">tap to add marks</span>
            )}
          </div>
        </div>
      </div>

      {/* Dot navigation */}
      <div className="flex items-center gap-2 mt-4">
        {slides.map((s, i) => (
          <button
            key={s.key}
            onClick={() => goTo(i)}
            className="transition-all duration-300"
            style={{
              width: i === idx ? 18 : 6,
              height: 6,
              borderRadius: 9999,
              background: i === idx ? 'hsl(var(--foreground))' : 'hsl(var(--border))',
            }}
          />
        ))}
      </div>
    </div>
  );
}

// ── Course list ───────────────────────────────────────────────────────────────

function CourseListView({ courses, onSelect, onImport }: {
  courses: Course[];
  onSelect: (id: string) => void;
  onImport: () => void;
}) {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  return (
    <div className="max-w-2xl">
      {/* Cycling ring */}
      <GradesCycleRing courses={courses} onSelect={onSelect} />

      <div className="flex items-center justify-between mt-6 mb-3">
        <p className="text-xs uppercase tracking-widest text-muted-foreground font-medium">Subjects</p>
        <Button variant="secondary" size="sm" onClick={onImport}>+ Import</Button>
      </div>

      <div className="space-y-2">
        {courses.map(c => {
          const avg = c.currentAverage != null && c.currentAverage > 0 ? c.currentAverage : null;
          const color = avg == null ? undefined
            : avg >= 75 ? '#22c55e'
            : avg >= 65 ? '#84cc16'
            : avg >= 50 ? '#f59e0b'
            : '#ef4444';
          return (
            <button
              key={c.id}
              onClick={() => onSelect(c.id)}
              className="w-full text-left px-5 py-4 rounded-xl border border-border hover:bg-muted/40 transition-colors flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {c.code && c.name && <span className="text-xs font-mono text-muted-foreground">{c.code}</span>}
                  <p className="text-sm font-medium text-foreground truncate">{c.name || c.code || (isHighSchool ? 'Unnamed subject' : 'Unnamed course')}</p>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {avg == null
                    ? 'No marks yet — tap to add'
                    : [(c.lecturerName?.trim().length ?? 0) > 1 ? c.lecturerName : null, c.semester].filter(Boolean).join(' · ')}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {avg != null && (
                  <span className="text-sm font-semibold" style={{ color }}>{avg.toFixed(1)}%</span>
                )}
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

const GradesPage = ({ embedded = false }: { embedded?: boolean }) => {
  const { user } = useAuth();
  const isHighSchool = user?.educationLevel === 'high_school';
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'search' | 'upload' | 'detail'>('list');
  const [uploadPrefill, setUploadPrefill] = useState<{ university: string; courseCode: string } | undefined>();
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);

  const loadCourses = async () => {
    setLoading(true);
    try {
      const data = await listCourses();
      setCourses(data);
    } catch (err) {
      toast({ title: 'Could not load grades data', description: err instanceof Error ? err.message : 'Try refreshing', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void loadCourses(); }, []);

  const goToCourse = (id: string) => { setSelectedCourseId(id); setView('detail'); };
  const goToUpload = (prefill?: { university: string; courseCode: string }) => { setUploadPrefill(prefill); setView('upload'); };
  // HS students skip the community search (uni-focused) and go straight to upload
  const goToSearch = () => {
    if (isHighSchool) { goToUpload(); } else { setUploadPrefill(undefined); setView('search'); }
  };
  const goToList = () => { setView('list'); setSelectedCourseId(null); setUploadPrefill(undefined); void loadCourses(); };

  const wrapClass = embedded ? 'h-full flex flex-col' : 'bg-background';
  const innerClass = embedded
    ? 'flex-1 min-h-0 flex flex-col overflow-y-auto px-6 py-5'
    : 'px-4 py-5 sm:px-6 sm:py-8 max-w-4xl sm:mx-auto';

  return (
    <div className={wrapClass}>
      <div className={innerClass}>
        {/* Header */}
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-foreground" style={{ fontFamily: "'Lora', serif", fontSize: '32px', fontWeight: 500 }}>
              Grade Intelligence
            </h1>
            <p className="text-muted-foreground text-sm">Track assessments and forecast your final grade.</p>
          </div>
          {(view === 'list' || view === 'search' || view === 'upload') && (
            <div className="flex gap-2 pt-1 shrink-0">
              {view !== 'list' && (
                <Button variant="ghost" size="sm" onClick={goToList} className="gap-1">
                  <ChevronLeft className="w-4 h-4" /> Back
                </Button>
              )}
              {view === 'list' && (
                <Button variant="secondary" size="sm" onClick={goToSearch} className="gap-1">
                  {isHighSchool ? '+ Add subject' : '+ Import course'}
                </Button>
              )}
            </div>
          )}
        </div>

        {loading ? (
          <p className="text-muted-foreground text-sm">Loading…</p>
        ) : view === 'search' ? (
          <CommunitySearchView onDone={goToList} onUploadInstead={goToUpload} />
        ) : view === 'upload' ? (
          <UploadView onDone={goToList} prefill={uploadPrefill} />
        ) : view === 'detail' && selectedCourseId ? (
          <CourseDetailView courseId={selectedCourseId} onBack={goToList} />
        ) : courses.length === 0 ? (
          <CommunitySearchView onDone={goToList} onUploadInstead={goToUpload} />
        ) : (
          <CourseListView courses={courses} onSelect={goToCourse} onImport={goToSearch} />
        )}
      </div>
    </div>
  );
};

export default GradesPage;
