// Wave 2: Course Outline Parser
// Extracts course structure from text, PDF, or image uploads

import { ParsedCourseOutline, ParsedAssessment } from '../types/grade';

export class CourseOutlineParser {
  /**
   * Parse course outline from text content
   */
  static parseText(text: string): ParsedCourseOutline {
    const outline: ParsedCourseOutline = {
      courseName: '',
      semester: 'Spring',
      year: new Date().getFullYear(),
      assessments: []
    };

    // Extract course name (look for patterns like "Course:" or first header-like line)
    const nameMatch = text.match(/(?:Course|Module|Subject|Class)[\s:]*([^:\n]+)/i);
    if (nameMatch) {
      outline.courseName = nameMatch[1].trim();
    }

    // Extract course code
    const codeMatch = text.match(/(?:Code|Number|ID)[\s:]*([A-Z]{2,4}\d{3,4})/i);
    if (codeMatch) {
      outline.courseCode = codeMatch[1];
    }

    // Extract lecturer/instructor
    const lecturerMatch = text.match(/(?:Instructor|Lecturer|Professor|Taught by)[\s:]*([^\n]+)/i);
    if (lecturerMatch) {
      outline.lecturer = lecturerMatch[1].trim();
    }

    // Extract semester
    const semesterMatch = text.match(/(?:Semester|Term|Session)[\s:]*([^\n]+)/i);
    if (semesterMatch) {
      const sem = semesterMatch[1].toLowerCase();
      if (sem.includes('spring')) outline.semester = 'Spring';
      else if (sem.includes('fall') || sem.includes('autumn')) outline.semester = 'Fall';
      else if (sem.includes('summer')) outline.semester = 'Summer';
      else if (sem.includes('winter')) outline.semester = 'Winter';
    }

    // Extract year
    const yearMatch = text.match(/(?:Year|Academic Year)[\s:]*(\d{4})/);
    if (yearMatch) {
      outline.year = parseInt(yearMatch[1]);
    }

    // Extract target grade if mentioned
    const targetMatch = text.match(/(?:Target|Goal|Aim)[\s:]*([A-F][+\-]?)/i);
    if (targetMatch) {
      outline.targetGrade = targetMatch[1].toUpperCase();
    }

    // Extract assessments (look for common patterns)
    outline.assessments = this.extractAssessments(text);

    return outline;
  }

  /**
   * Extract assessment items from text
   */
  private static extractAssessments(text: string): ParsedAssessment[] {
    const assessments: ParsedAssessment[] = [];
    const lines = text.split('\n');

    const typePatterns: Record<string, RegExp> = {
      exam:          /\b(exam|final|midterm|mid-term|test|quiz|assessment)\b/i,
      assignment:    /\b(assignment|homework|essay|paper|writing|submission|task)\b/i,
      project:       /\b(project|group.{0,10}work|presentation|report|portfolio)\b/i,
      practical:     /\b(practical|prac|lab|experiment|tutorial)\b/i,
      participation: /\b(participation|discussion|attendance|classwork|class.{0,5}work)\b/i,
    };

    // Patterns that extract (name, weight%) from a line — ordered most-to-least specific
    const weightPatterns = [
      // "Assignment 1 - 20%"  or  "Assignment 1 – 20%"
      /^[\d\.\-]*\s*(.+?)\s*[-–—]\s*(\d{1,3})\s*%/,
      // "Assignment 1 = 20%"
      /^[\d\.\-]*\s*(.+?)\s*=\s*(\d{1,3})\s*%/,
      // "Assignment 1: 20%"
      /^[\d\.\-]*\s*(.+?)\s*:\s*(\d{1,3})\s*%/,
      // "Assignment 1 (20%)"
      /^[\d\.\-]*\s*(.+?)\s*\((\d{1,3})\s*%\)/,
      // "Assignment 1  20%"  (tab or multi-space as separator — common in tables)
      /^[\d\.\-]*\s*(.+?)\s{2,}(\d{1,3})\s*%/,
      // Line ends in weight: "20%  Assignment 1" reversed
      /^(\d{1,3})\s*%\s+(.+)$/,
    ];

    // Section header detection — lines matching these signal we've entered an assessment section
    const sectionHeader = /^\s*(assessment|evaluation|mark.{0,10}allocation|mark.{0,10}scheme|grading|coursework|assessment.{0,10}breakdown|assessment.{0,10}structure|assessment.{0,10}plan|assessment.{0,10}summary)\b/i;
    // Once inside a section, stop at the next major section header
    const stopHeader = /^\s*(learning.{0,10}outcome|course.{0,10}content|syllabus|schedule|timetable|prerequisite|contact|lecturer|textbook|reading)/i;

    let inSection = false;
    let sectionlessAttempt = false;

    const tryExtract = (line: string, i: number) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.length > 120) return;

      for (const pat of weightPatterns) {
        const m = trimmed.match(pat);
        if (!m) continue;

        let name: string, weightStr: string;
        // Reversed pattern (weight first)
        if (pat === weightPatterns[5]) {
          weightStr = m[1]; name = m[2];
        } else {
          name = m[1]; weightStr = m[2];
        }

        name = name.replace(/^[\d\.\-\*•]+\s*/, '').trim();
        const weight = parseInt(weightStr);

        if (!name || name.length < 2 || weight < 1 || weight > 100) return;
        // Skip if name is clearly not an assessment (e.g. a year number)
        if (/^\d{4}$/.test(name)) return;

        let type = 'other';
        for (const [typeKey, pattern] of Object.entries(typePatterns)) {
          if (pattern.test(name)) { type = typeKey; break; }
        }

        const assessment: ParsedAssessment = { name, type, weight };

        // Look for due date on same or next line
        const dueSources = [trimmed, lines[i + 1] || ''];
        for (const src of dueSources) {
          const dm = src.match(/(?:due|deadline|date)[\s:]*([A-Za-z0-9 ,]+\d{4}|[A-Za-z]+ \d{1,2})/i);
          if (dm) { assessment.dueDate = dm[1].trim(); break; }
        }

        assessments.push(assessment);
        return;
      }
    };

    // First pass: respect section headers
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (sectionHeader.test(line)) { inSection = true; continue; }
      if (inSection && stopHeader.test(line)) { inSection = false; continue; }
      if (inSection) tryExtract(line, i);
    }

    // Second pass: if nothing found, scan whole document (no-header outlines)
    if (assessments.length === 0) {
      sectionlessAttempt = true;
      for (let i = 0; i < lines.length; i++) tryExtract(lines[i], i);
    }

    // Deduplicate by name
    const seen = new Set<string>();
    const unique = assessments.filter(a => {
      const key = a.name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // Normalize weights to 100 if they're off (e.g. sum to 95 due to rounding)
    const totalWeight = unique.reduce((s, a) => s + a.weight, 0);
    if (unique.length > 0 && totalWeight > 0 && totalWeight !== 100) {
      const norm = unique.map(a => ({ a, exact: (a.weight / totalWeight) * 100, rounded: Math.floor((a.weight / totalWeight) * 100) }));
      let rem = 100 - norm.reduce((s, w) => s + w.rounded, 0);
      norm.sort((a, b) => (b.exact - b.rounded) - (a.exact - a.rounded));
      norm.forEach((w, idx) => { w.a.weight = w.rounded + (idx < rem ? 1 : 0); });
    }

    void sectionlessAttempt; // suppress unused warning
    return unique;
  }

  /**
   * Parse course outline from PDF (basic implementation)
   * Note: Full PDF parsing would require a library like pdf-parse
   */
  static async parsePDF(buffer: Buffer): Promise<ParsedCourseOutline> {
    // In production, use a PDF library like:
    // const pdfParse = require('pdf-parse');
    // const data = await pdfParse(buffer);
    // return this.parseText(data.text);

    // For now, return basic structure
    return {
      courseName: 'Uploaded Course',
      semester: 'Spring',
      year: new Date().getFullYear(),
      assessments: []
    };
  }

  /**
   * Extract text from image using OCR (basic stub)
   * Note: Requires OCR library like Tesseract
   */
  static async parseImage(buffer: Buffer): Promise<ParsedCourseOutline> {
    // In production, use OCR library like:
    // const Tesseract = require('tesseract.js');
    // const result = await Tesseract.recognize(buffer);
    // return this.parseText(result.data.text);

    // For now, return basic structure
    return {
      courseName: 'Uploaded Course',
      semester: 'Spring',
      year: new Date().getFullYear(),
      assessments: []
    };
  }

  /**
   * Validate parsed course outline
   */
  static validate(outline: ParsedCourseOutline): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!outline.courseName || outline.courseName.length === 0) {
      errors.push('Course name is required');
    }

    if (outline.assessments.length > 0) {
      const totalWeight = outline.assessments.reduce((sum, a) => sum + a.weight, 0);
      if (totalWeight !== 100) {
        errors.push(`Assessment weights must total 100% (got ${totalWeight}%)`);
      }

      outline.assessments.forEach((assessment, index) => {
        if (!assessment.name || assessment.name.length === 0) {
          errors.push(`Assessment ${index + 1}: name is required`);
        }
        if (assessment.weight < 0 || assessment.weight > 100) {
          errors.push(`Assessment ${index + 1}: weight must be between 0 and 100`);
        }
      });
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

/**
 * Example course outline in text format:
 * 
 * Course: Introduction to Mathematics
 * Code: MATH101
 * Semester: Spring 2024
 * Instructor: Dr. Johnson
 * Target Grade: B+
 * 
 * Assessments:
 * 1. Participation - 10%
 * 2. Quizzes - 20%
 *    Due: Weekly
 * 3. Assignments - 20%
 *    Due: Fridays
 * 4. Midterm Exam - 25%
 *    Due: March 15, 2024
 * 5. Final Project - 15%
 *    Due: May 1, 2024
 * 6. Final Exam - 10%
 *    Due: May 20, 2024
 */
