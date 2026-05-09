export interface MCQ {
  id: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface ShortAnswer {
  id: string;
  question: string;
  memo: string;
}

export interface EssayQuestion {
  id: string;
  prompt: string;
  memo: string;
}

export interface MockTest {
  title: string;
  createdAt: string;
  difficulty: MockTestDifficulty;
  mode: MockTestMode;
  multipleChoice: MCQ[];
  shortAnswers: ShortAnswer[];
  essays: EssayQuestion[];
  answerMemo: string;
}

export type MockTestDifficulty = 'easy' | 'medium' | 'hard';
export type MockTestMode = 'mcq' | 'short' | 'mixed';

const DIFFICULTY_PRESETS: Record<MockTestDifficulty, { mcq: number; short: number; essay: number }> = {
  easy: { mcq: 4, short: 2, essay: 1 },
  medium: { mcq: 6, short: 4, essay: 2 },
  hard: { mcq: 8, short: 5, essay: 3 },
};

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function mulberry32(seed: number) {
  let t = seed;
  return () => {
    t += 0x6D2B79F5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.trim())
    .filter(s => s.length >= 20);
}

function extractKeyTerms(text: string): string[] {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const stop = new Set([
    'the','and','or','to','of','in','a','is','it','that','this','for','on','as','with','are','be','by','an','from','at','if','when','then','than','into','can','will','may','we','you','they','their','our','your','not','but','also','such','these','those','was','were','has','have','had','do','does','did','using','use','used','over','under','between','within','during','because','there','therefore','which','what','how','why'
  ]);

  const words = cleaned.split(' ').filter(w => w.length >= 4 && !stop.has(w));
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 18)
    .map(([w]) => w);
}

function pick<T>(rng: () => number, items: T[]): T {
  return items[Math.floor(rng() * items.length)];
}

function unique<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

export function generateMockTestFromNotes(params: {
  title: string;
  notes: string;
  mcqCount?: number;
  shortCount?: number;
  essayCount?: number;
  difficulty?: MockTestDifficulty;
  mode?: MockTestMode;
}): MockTest {
  const difficulty = params.difficulty ?? 'medium';
  const mode = params.mode ?? 'mixed';
  const preset = DIFFICULTY_PRESETS[difficulty];

  let mcqCount = params.mcqCount ?? preset.mcq;
  let shortCount = params.shortCount ?? preset.short;
  let essayCount = params.essayCount ?? preset.essay;

  if (mode === 'mcq') {
    shortCount = 0;
    essayCount = 0;
  } else if (mode === 'short') {
    mcqCount = 0;
    essayCount = 0;
    shortCount = Math.max(shortCount, preset.short + 2);
  }

  const notes = params.notes.trim();
  const seed = hashString(params.title + '|' + notes);
  const rng = mulberry32(seed);
  const terms = extractKeyTerms(notes);
  const sentences = splitSentences(notes);

  const fallbackTerm = (idx: number) => `concept ${idx + 1}`;
  const getTerm = (idx: number) => terms[idx] ?? fallbackTerm(idx);

  const makeExplanation = (term: string) => {
    const found = sentences.find(s => s.toLowerCase().includes(term.toLowerCase()));
    return found ? found : `Review your notes for how “${term}” is defined and applied.`;
  };

  const mcqs = Array.from({ length: mcqCount }).map((_, i) => {
    const term = getTerm(i);
    const distractors = unique(
      Array.from({ length: 8 })
        .map(() => pick(rng, terms.length ? terms : [fallbackTerm(0), fallbackTerm(1), fallbackTerm(2), fallbackTerm(3)]))
        .filter(t => t !== term)
    ).slice(0, 3);

    const options = unique([term, ...distractors]);
    while (options.length < 4) options.push(fallbackTerm(options.length));
    // Shuffle options
    for (let j = options.length - 1; j > 0; j--) {
      const k = Math.floor(rng() * (j + 1));
      [options[j], options[k]] = [options[k], options[j]];
    }
    const answerIndex = options.indexOf(term);

    return {
      id: `mcq_${i}`,
      question: `Which term best matches the key idea: “${term}”?`,
      options,
      answerIndex: answerIndex < 0 ? 0 : answerIndex,
      explanation: makeExplanation(term),
    };
  });

  const shorts = Array.from({ length: shortCount }).map((_, i) => {
    const term = getTerm(i + mcqCount);
    return {
      id: `short_${i}`,
      question: `Explain “${term}” in 2–4 sentences and give one example.`,
      memo: makeExplanation(term),
    };
  });

  const essays = Array.from({ length: essayCount }).map((_, i) => {
    const t1 = getTerm(i + mcqCount + shortCount);
    const t2 = getTerm(i + mcqCount + shortCount + 1);
    const chosen = rng() > 0.5 ? t1 : t2;
    return {
      id: `essay_${i}`,
      prompt: `Write an essay discussing “${chosen}”. Include: (1) definition, (2) principles, (3) a worked/real example, (4) common mistakes.`,
      memo: `A strong answer should define “${chosen}”, connect it to related ideas in your notes, and demonstrate application with an example. ${makeExplanation(chosen)}`,
    };
  });

  const memoLines: string[] = [];
  memoLines.push('Multiple Choice Answers:');
  for (const q of mcqs) {
    memoLines.push(`- ${q.id}: ${q.options[q.answerIndex]}`);
  }
  memoLines.push('');
  memoLines.push('Short Answer Memos:');
  for (const q of shorts) {
    memoLines.push(`- ${q.id}: ${q.memo}`);
  }
  memoLines.push('');
  memoLines.push('Essay Guidance:');
  for (const q of essays) {
    memoLines.push(`- ${q.id}: ${q.memo}`);
  }

  return {
    title: params.title.trim() || 'Mock Test',
    createdAt: new Date().toISOString(),
    difficulty,
    mode,
    multipleChoice: mcqs,
    shortAnswers: shorts,
    essays,
    answerMemo: memoLines.join('\n'),
  };
}
