export interface GeneratedCard {
  front: string;
  back: string;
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
    'the','and','or','to','of','in','a','is','it','that','this','for','on','as','with','are','be','by','an','from','at','if','when','then','than','into','can','will','may','we','you','they','their','our','your','not','but','also','such','these','those','was','were','has','have','had','do','does','did'
  ]);

  const words = cleaned.split(' ').filter(w => w.length >= 4 && !stop.has(w));
  const freq = new Map<string, number>();
  for (const w of words) freq.set(w, (freq.get(w) ?? 0) + 1);

  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([w]) => w);
}

export function generateFlashcardsFromNotes(notes: string, maxCards = 20): GeneratedCard[] {
  const text = notes.trim();
  if (!text) return [];

  const cards: GeneratedCard[] = [];

  // Pattern 1: "Term: definition" lines
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  for (const line of lines) {
    const m = line.match(/^(.{3,60}?)\s*[:\-–]\s*(.{10,})$/);
    if (m) {
      const front = m[1].trim();
      const back = m[2].trim();
      if (front && back) cards.push({ front, back });
    }
    if (cards.length >= maxCards) return dedupe(cards).slice(0, maxCards);
  }

  // Pattern 2: keyword-in-sentence cards
  const sentences = splitSentences(text);
  const terms = extractKeyTerms(text);
  for (const term of terms) {
    const sentence = sentences.find(s => s.toLowerCase().includes(term.toLowerCase()));
    if (!sentence) continue;
    cards.push({
      front: `What is ${term}?`,
      back: sentence,
    });
    if (cards.length >= maxCards) break;
  }

  return dedupe(cards).slice(0, maxCards);
}

function dedupe(cards: GeneratedCard[]): GeneratedCard[] {
  const seen = new Set<string>();
  const out: GeneratedCard[] = [];
  for (const c of cards) {
    const key = `${c.front.toLowerCase()}|${c.back.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(c);
  }
  return out;
}
