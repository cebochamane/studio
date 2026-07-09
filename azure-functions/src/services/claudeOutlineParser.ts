import { envConfig } from '../shared/env';

interface ParsedAssessment {
  name: string;
  type: 'assignment' | 'quiz' | 'test' | 'exam' | 'practical' | 'project' | 'other';
  weight: number;
  dueDate?: string | null;
}

export interface ClaudeParsedOutline {
  courseName: string;
  courseCode: string | null;
  lecturer: string | null;
  semester: string;
  year: number;
  credits: number | null;
  assessments: ParsedAssessment[];
}

export class ClaudeOutlineParser {
  static isConfigured(): boolean {
    return !!(envConfig.getOptional('anthropicKey'));
  }

  static async parseOutline(
    text: string,
    hints: {
      moduleName?: string;
      courseCode?: string;
      semester?: string;
      lecturerName?: string;
      credits?: number;
    }
  ): Promise<ClaudeParsedOutline> {
    const key = envConfig.getOptional('anthropicKey');
    if (!key) throw new Error('ANTHROPIC_API_KEY not configured');

    const prompt = `You are parsing a university course outline / course information document. Extract the structured information below.

COURSE OUTLINE TEXT:
${text.slice(0, 12000)}

USER-PROVIDED HINTS (use as a tiebreaker only — the document takes priority):
- Course code: ${hints.courseCode || 'not provided'}
- Semester: ${hints.semester || 'not provided'}
- Lecturer name: ${hints.lecturerName || 'not provided'}

INSTRUCTIONS:
1. Extract the full course name from the document title or heading (e.g. "Networks and Operating Systems"). Do NOT use prerequisite subjects or recommended subjects mentioned in the body as the course name.
2. Extract the course code (e.g. "CSC3002F").
3. Extract the main lecturer / course convener name in clean format (e.g. "Patrick Marais"). Omit titles like "Prof", "Dr", "A/Prof". Do NOT return a single character or punctuation.
4. Extract semester ("Semester 1" or "Semester 2") and the year as an integer.
5. Extract ALL graded assessments with their FINAL GRADE % weights. CRITICAL rules:
   - The final weights you extract MUST sum to approximately 100%. If they don't, you have found the wrong section — keep looking.
   - Look for a section titled "Course Requirements", "Assessment Structure", "Mark Breakdown", "Weighting", or similar — this is where the real final grade weights are stated.
   - DO NOT confuse pass thresholds / sub-minima (e.g. "45% subminimum", "need 50% to pass") with assessment weights.
   - DO NOT confuse late submission penalties (e.g. "10% penalty") with assessment weights.
   - DO NOT confuse DP requirements with assessment weights.
   - DO NOT extract values from practical schedule tables — a "Prac %" or "Mark" column in a schedule shows relative weight within a component, NOT the final grade contribution. Only use the summary line (e.g. "Practical work: 30%") for the final weight.
   - DO NOT include lecture slots, tutorial times, venues, or policy items as assessments.
   - If a top-level component (e.g. "Practical work: 30%") has named sub-groups with their own explicitly stated FINAL GRADE % (not schedule-table relative weights), include the sub-groups. Otherwise include just the parent component.
   - Assessment types must be one of: "assignment", "quiz", "test", "exam", "practical", "project", "other".
   - For due dates use ISO format YYYY-MM-DD only when a specific calendar date is given; otherwise omit.

Respond ONLY with valid JSON — no markdown fences, no explanation:
{
  "courseName": "string",
  "courseCode": "string or null",
  "lecturer": "string or null",
  "semester": "Semester 1",
  "year": 2026,
  "credits": null,
  "assessments": [
    { "name": "string", "type": "test", "weight": 20, "dueDate": "2026-03-25" }
  ]
}`;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 1024,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      const err = await response.text().catch(() => '');
      throw new Error(`Claude API error: ${response.status} ${err}`);
    }

    const data: any = await response.json();
    const content = data.content?.[0]?.text?.trim();
    if (!content) throw new Error('Empty response from Claude');

    const jsonStr = content.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim();
    const result = JSON.parse(jsonStr);

    const lecturer = typeof result.lecturer === 'string' && result.lecturer.trim().length > 1
      ? result.lecturer.trim()
      : hints.lecturerName || null;

    return {
      courseName: result.courseName || hints.moduleName || 'Unnamed Course',
      courseCode: result.courseCode || hints.courseCode || null,
      lecturer,
      semester: result.semester || hints.semester || 'Semester 1',
      year: Number(result.year) || new Date().getFullYear(),
      credits: result.credits ? Number(result.credits) : null,
      assessments: (result.assessments || []).map((a: any) => ({
        name: String(a.name),
        type: a.type || 'other',
        weight: Number(a.weight) || 0,
        dueDate: a.dueDate || null,
      })),
    };
  }
}
