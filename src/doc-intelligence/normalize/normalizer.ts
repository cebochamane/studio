/**
 * Document Normalizer
 *
 * Transforms raw Azure Document Intelligence output into structured,
 * normalized documents with type-specific schemas.
 */

import type {
  DocumentIntelligenceResult,
  NormalizedDocument,
  DocumentSection,
  DocumentType,
  AssessmentInfo,
  GradeWeighting,
  TimetableEvent,
} from '../types';

export interface NormalizeOptions {
  userId: string;
  documentId: string;
  fileName: string;
  blobUrl: string;
  documentType?: DocumentType;
}

/**
 * Normalize raw Document Intelligence output into a structured document.
 * Detects document type from content if not specified.
 */
export function normalizeDocument(
  raw: DocumentIntelligenceResult,
  options: NormalizeOptions
): NormalizedDocument {
  const documentType = options.documentType || detectDocumentType(raw.content);
  const sections = extractSections(raw);
  const keyConcepts = extractKeyConcepts(raw);

  const doc: NormalizedDocument = {
    id: options.documentId,
    userId: options.userId,
    documentType,
    fileName: options.fileName,
    blobUrl: options.blobUrl,
    status: 'completed',
    title: extractTitle(raw, options.fileName),
    sections,
    keyConcepts,
    pageCount: raw.pages?.length || 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  // Type-specific enrichment
  switch (documentType) {
    case 'course_outline':
      doc.assessments = extractAssessments(raw);
      doc.weighting = extractWeighting(raw);
      break;
    case 'assessment_guide':
      doc.weighting = extractWeighting(raw);
      break;
    case 'timetable':
      doc.events = extractTimetableEvents(raw);
      break;
  }

  return doc;
}

/**
 * Detect document type from content analysis.
 */
function detectDocumentType(content: string): DocumentType {
  const lower = content.toLowerCase();

  if (lower.includes('course outline') || lower.includes('syllabus') || lower.includes('module outline')) {
    return 'course_outline';
  }
  if (lower.includes('assessment') && (lower.includes('weight') || lower.includes('mark') || lower.includes('grade'))) {
    return 'assessment_guide';
  }
  if (lower.includes('timetable') || lower.includes('schedule') || lower.includes('lecture times')) {
    return 'timetable';
  }
  if (lower.includes('study guide') || lower.includes('revision guide')) {
    return 'study_guide';
  }
  if (lower.includes('exam') || lower.includes('test') || lower.includes('paper')) {
    return 'exam_paper';
  }
  if (lower.includes('lecture') || lower.includes('chapter') || lower.includes('module')) {
    return 'lecture_notes';
  }

  return 'other';
}

/**
 * Extract title from document content or filename.
 */
function extractTitle(raw: DocumentIntelligenceResult, fileName: string): string {
  // Try to find a title in the first page
  const firstPage = raw.pages?.[0]?.content;
  if (firstPage) {
    const lines = firstPage.split('\n').filter(l => l.trim());
    if (lines.length > 0 && lines[0].length < 200) {
      return lines[0].trim();
    }
  }

  // Fall back to filename without extension
  return fileName.replace(/\.[^/.]+$/, '').replace(/[-_]/g, ' ');
}

/**
 * Extract document sections from pages.
 */
function extractSections(raw: DocumentIntelligenceResult): DocumentSection[] {
  const sections: DocumentSection[] = [];

  for (const page of raw.pages || []) {
    const content = page.content.trim();
    if (!content) continue;

    // Try to split by headings (lines that are all caps or end with colon)
    const parts = content.split(/\n(?=[A-Z\s]{3,}:?)/);
    
    for (const part of parts) {
      const lines = part.trim().split('\n');
      const title = lines[0]?.trim() || `Page ${page.pageNumber}`;
      const body = lines.slice(1).join('\n').trim();

      sections.push({
        id: `section-${sections.length + 1}`,
        title,
        content: body || title,
        pageNumber: page.pageNumber,
        sectionType: classifySection(title),
      });
    }
  }

  return sections;
}

/**
 * Classify a section based on its title.
 */
function classifySection(title: string): DocumentSection['sectionType'] {
  const lower = title.toLowerCase();
  if (lower.includes('introduction') || lower.includes('overview')) return 'introduction';
  if (lower.includes('conclusion') || lower.includes('summary')) return 'conclusion';
  if (lower.includes('reference') || lower.includes('bibliography')) return 'reference';
  if (lower.includes('appendix') || lower.includes('attachment')) return 'appendix';
  return 'body';
}

/**
 * Extract key concepts from document content.
 */
function extractKeyConcepts(raw: DocumentIntelligenceResult): string[] {
  const concepts: string[] = [];
  const content = raw.content;

  // Look for bold/emphasized terms, key terms sections, etc.
  const keyTermPatterns = [
    /key (?:concepts?|terms?|points?):\s*([^\n]+)/gi,
    /(?:important|essential|critical)\s+(?:concepts?|terms?):\s*([^\n]+)/gi,
  ];

  for (const pattern of keyTermPatterns) {
    const matches = content.matchAll(pattern);
    for (const match of matches) {
      const terms = match[1].split(/[,;]\s*/).map(t => t.trim()).filter(Boolean);
      concepts.push(...terms);
    }
  }

  return [...new Set(concepts)].slice(0, 20);
}

/**
 * Extract assessment information from course outlines.
 */
function extractAssessments(raw: DocumentIntelligenceResult): AssessmentInfo[] {
  const assessments: AssessmentInfo[] = [];
  const content = raw.content;

  // Pattern: "Assignment 1 (20%)" or "Test 1 - 15%"
  const assessmentPattern = /([A-Za-z\s]+?)\s*[(-]\s*(\d+)%\s*[)-]?/gi;
  const matches = content.matchAll(assessmentPattern);

  for (const match of matches) {
    const name = match[1].trim();
    const weight = parseInt(match[2], 10);

    if (name && !isNaN(weight)) {
      assessments.push({
        name,
        type: classifyAssessmentType(name),
        weight,
      });
    }
  }

  return assessments;
}

/**
 * Classify assessment type from name.
 */
function classifyAssessmentType(name: string): AssessmentInfo['type'] {
  const lower = name.toLowerCase();
  if (lower.includes('exam') || lower.includes('final')) return 'exam';
  if (lower.includes('test')) return 'test';
  if (lower.includes('assignment')) return 'assignment';
  if (lower.includes('project')) return 'project';
  if (lower.includes('quiz')) return 'quiz';
  if (lower.includes('practical') || lower.includes('lab')) return 'practical';
  return 'other';
}

/**
 * Extract grade weighting from assessment guides.
 */
function extractWeighting(raw: DocumentIntelligenceResult): GradeWeighting[] {
  const weighting: GradeWeighting[] = [];
  const content = raw.content;

  // Pattern: tables with component and weight columns
  for (const page of raw.pages || []) {
    for (const table of page.tables || []) {
      // Find weight column
      const headerRow = table.cells.filter(c => c.rowIndex === 0);
      const weightColIndex = headerRow.findIndex(
        c => c.content.toLowerCase().includes('weight') || c.content.includes('%')
      );
      const nameColIndex = headerRow.findIndex(
        c => c.content.toLowerCase().includes('component') || c.content.toLowerCase().includes('assessment')
      );

      if (weightColIndex >= 0 && nameColIndex >= 0) {
        for (let row = 1; row < table.rowCount; row++) {
          const nameCell = table.cells.find(c => c.rowIndex === row && c.columnIndex === nameColIndex);
          const weightCell = table.cells.find(c => c.rowIndex === row && c.columnIndex === weightColIndex);

          if (nameCell && weightCell) {
            const weight = parseInt(weightCell.content.replace(/[^0-9]/g, ''), 10);
            if (!isNaN(weight)) {
              weighting.push({
                component: nameCell.content.trim(),
                weight,
              });
            }
          }
        }
      }
    }
  }

  return weighting;
}

/**
 * Extract timetable events from timetable documents.
 */
function extractTimetableEvents(raw: DocumentIntelligenceResult): TimetableEvent[] {
  const events: TimetableEvent[] = [];
  const daysOfWeek = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];

  for (const page of raw.pages || []) {
    for (const table of page.tables || []) {
      const headerRow = table.cells.filter(c => c.rowIndex === 0);
      const dayColumns = headerRow.map((c, i) => ({
        index: i,
        day: daysOfWeek.find(d => c.content.toLowerCase().includes(d)),
      })).filter(d => d.day);

      for (const dayCol of dayColumns) {
        for (let row = 1; row < table.rowCount; row++) {
          const timeCell = table.cells.find(c => c.rowIndex === row && c.columnIndex === 0);
          const eventCell = table.cells.find(c => c.rowIndex === row && c.columnIndex === dayCol.index);

          if (timeCell && eventCell && eventCell.content.trim()) {
            const timeMatch = timeCell.content.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
            if (timeMatch) {
              events.push({
                subject: eventCell.content.trim(),
                dayOfWeek: dayCol.day!,
                startTime: timeMatch[1],
                endTime: timeMatch[2],
                type: 'lecture',
              });
            }
          }
        }
      }
    }
  }

  return events;
}