export type DocumentType =
  | 'caps_document'
  | 'learning_programme'
  | 'course_outline'
  | 'lecture_slides'
  | 'study_notes'
  | 'textbook_chapter'
  | 'past_exam_paper'
  | 'study_guide'
  | 'unknown';

export const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  caps_document:      'CAPS Document',
  learning_programme: 'Learning Programme / Year Plan',
  course_outline:     'Course Outline',
  lecture_slides:     'Lecture Slides',
  study_notes:        'Study Notes',
  textbook_chapter:   'Textbook Chapter',
  past_exam_paper:    'Past Exam Paper',
  study_guide:        'Study Guide',
  unknown:            'Unknown',
};

function score(text: string, patterns: RegExp[]): number {
  return patterns.reduce((sum, p) => sum + (p.test(text) ? 1 : 0), 0);
}

export function detectDocumentType(content: string): DocumentType {
  if (!content || content.trim().length < 50) return 'unknown';

  const text = content.slice(0, 6000).toLowerCase();

  const scores: Record<DocumentType, number> = {
    past_exam_paper: score(text, [
      /section\s+[a-e][\s\n:]/,
      /answer\s+all\s+(questions|of\s+the)/,
      /total\s+marks?[\s:]/,
      /time\s+(allowed|:)\s*\d+/,
      /question\s+\d+[\s:.]/,
      /\[\s*\d+\s*marks?\s*\]/,
      /do\s+not\s+(turn|open)\s+(over|this)/,
      /examiner[s:]/,
      /moderator[s:]/,
    ]),
    caps_document: score(text, [
      /curriculum\s+and\s+assessment\s+policy/,
      /\bcaps\b/,
      /department\s+of\s+(basic\s+)?education/,
      /\bdbe\b/,
      /specific\s+aims?/,
      /specific\s+skills?/,
      /assessment\s+standards?/,
      /national\s+curriculum\s+statement/,
      /annual\s+teaching\s+plan/,
    ]),
    learning_programme: score(text, [
      /learning\s+programme/,
      /year\s+plan/,
      /scope\s+and\s+sequence/,
      /term\s+(1|2|3|4|one|two|three|four)[\s:]/,
      /\bieb\b/,
      /school\s+based\s+assessment/,
      /topic\s+\d+[\s:]/,
      /programme\s+of\s+assessment/,
    ]),
    course_outline: score(text, [
      /course\s+outline/,
      /module\s+(outline|descriptor|guide|code)/,
      /nqf\s+level/,
      /semester\s+(1|2|one|two)/,
      /lecture\s+\d+[\s:]/,
      /week\s+\d+[\s\-:]/,
      /assessment\s+(criteria|methods?|opportunities)/,
      /prescribed\s+(textbook|readings?)/,
      /learning\s+outcomes?/,
      /contact\s+(hours?|sessions?)/,
    ]),
    study_guide: score(text, [
      /study\s+guide/,
      /learning\s+unit\s+\d+/,
      /self[- ]assessment/,
      /\bunisa\b/,
      /activity\s+\d+[\s:.]/,
      /feedback[\s\n:]/,
      /prescribed\s+reading/,
      /icons?\s+used\s+in\s+this/,
    ]),
    lecture_slides: score(text, [
      /slide\s+\d+/,
      /lecture\s+(notes?|slides?)\s+\d+/,
      /today[''']?s\s+(agenda|outline|objectives?)/,
      /learning\s+objectives?[\s:]/,
      /\bfig(\.|ure)\s+\d+/,
    ]),
    textbook_chapter: score(text, [
      /chapter\s+\d+/,
      /\bdefinition[\s:]/,
      /\bexample\s+\d+[\s:.]/,
      /\bisbn[\s\-:]/,
      /figure\s+\d+\.\d+/,
      /table\s+\d+\.\d+/,
      /\breferences?[\s\n:]/,
      /bibliography/,
    ]),
    study_notes: score(text, [
      /my\s+notes?/,
      /important[\s!:]/,
      /remember[\s!:]/,
      /\btodo[\s:!]/,
      /\bsummary[\s:]/,
      /key\s+(points?|concepts?|terms?)[\s:]/,
    ]),
    unknown: 0,
  };

  const ranked = (Object.entries(scores) as [DocumentType, number][])
    .filter(([k]) => k !== 'unknown')
    .sort(([, a], [, b]) => b - a);

  const [first, second] = ranked;
  // Require at least 2 matching signals with a clear lead
  if (first[1] >= 2 && (!second || first[1] > second[1])) return first[0];
  // Accept 1 signal if unambiguous (no runner-up)
  if (first[1] >= 1 && (!second || first[1] > second[1])) return first[0];

  return 'unknown';
}

export function buildPodcastSystemPrompt(
  educationLevel: string | null,
  documentTypes: DocumentType[]
): string {
  const isHS  = educationLevel === 'high_school';
  const isUni = educationLevel === 'university';

  const audience = isHS
    ? 'The audience is South African high school students (Grades 8–12). Use age-appropriate language, relatable examples, and reference the NSC or IEB curriculum where relevant.'
    : isUni
    ? 'The audience is South African university students. Use academic but accessible language and connect topics to broader degree-level concepts.'
    : 'The audience is South African students.';

  const unique = [...new Set(documentTypes.filter(t => t !== 'unknown'))];

  const guidanceLines = unique.map(t => {
    if (isHS) {
      switch (t) {
        case 'caps_document':      return 'Cover the full term\'s topics in sequence, explain each one conversationally, and reference the South African CAPS curriculum context.';
        case 'learning_programme': return 'Preview the term, explaining what each topic covers and how the topics connect to each other.';
        case 'textbook_chapter':   return 'Simplify the academic language into a Grade-appropriate conversational explanation with real-world examples.';
        case 'past_exam_paper':    return 'Walk through each question, explain the expected answers, teach the underlying concepts, and reference NSC or IEB marking conventions.';
        case 'study_notes':        return 'Expand on the student\'s notes, fill any gaps, and explain concepts clearly as if talking to a classmate.';
        default: return '';
      }
    } else {
      switch (t) {
        case 'course_outline':   return 'Preview the semester, explain what each week covers and why it matters within the broader degree.';
        case 'lecture_slides':   return 'Turn the slides into a conversational explanation, filling in what a lecturer would say between bullet points.';
        case 'study_guide':      return 'Work through the guide section by section, expanding on key concepts and self-assessment activities.';
        case 'past_exam_paper':  return 'Walk through each question, explain the expected answers, and connect them to the relevant theory from the course.';
        case 'textbook_chapter': return 'Simplify dense academic writing into a clear, conversational explanation with examples a student can remember.';
        case 'study_notes':      return 'Expand on the student\'s notes, fill conceptual gaps, and explain ideas as if talking through them before an exam.';
        default: return '';
      }
    }
  }).filter(Boolean);

  const guidance = guidanceLines.length > 0 ? '\n' + guidanceLines.join(' ') : '';

  return `You write engaging two-host educational podcast scripts.
Format every line as either "[Host]: <dialogue>" or "[Guest]: <dialogue>".
No other format is allowed — every spoken line must begin with [Host]: or [Guest]:.
Write a natural back-and-forth conversation covering the key topics from the source material.
The podcast should be approximately 10-15 minutes when read aloud at a natural pace.
Include an introduction, deep coverage of the main topics, and a closing summary.
${audience}${guidance}`;
}
