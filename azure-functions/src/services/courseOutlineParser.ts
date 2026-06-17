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

    // Common assessment type patterns
    const typePatterns = {
      exam: /exam|test|quiz|final|midterm|assessment/i,
      assignment: /assignment|homework|essay|paper|writing/i,
      project: /project|group.*work|presentation/i,
      practical: /practical|lab|experiment|hands-on/i,
      participation: /participation|discussion|attendance|class.*work/i
    };

    let currentAssessment: ParsedAssessment | null = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();

      // Look for assessment items (e.g., "Midterm Exam - 20%")
      const itemMatch = line.match(/^[\d\-\.]*\s*([^%\n]+?)(?:\s*[-–—]\s*)?(\d+)%/i);
      if (itemMatch) {
        if (currentAssessment) {
          assessments.push(currentAssessment);
        }

        const name = itemMatch[1].trim();
        const weight = parseInt(itemMatch[2]);

        // Determine type
        let type = 'other';
        for (const [typeKey, pattern] of Object.entries(typePatterns)) {
          if (pattern.test(name)) {
            type = typeKey;
            break;
          }
        }

        currentAssessment = {
          name,
          type,
          weight,
          description: undefined
        };

        // Try to extract due date from next line
        if (i + 1 < lines.length) {
          const nextLine = lines[i + 1].toLowerCase();
          const dateMatch = nextLine.match(/(?:due|deadline)[\s:]*([^,\n]+)/i);
          if (dateMatch) {
            currentAssessment.dueDate = dateMatch[1].trim();
          }
        }
      }
    }

    if (currentAssessment) {
      assessments.push(currentAssessment);
    }

    // Validate that weights sum to reasonable total
    const totalWeight = assessments.reduce((sum, a) => sum + a.weight, 0);
    if (totalWeight > 0 && totalWeight !== 100) {
      // Normalize weights to sum to 100 using largest remainder method
      // This avoids rounding errors that can cause sum to be 99 or 101
      const normalizedWeights = assessments.map(a => ({
        assessment: a,
        exact: (a.weight / totalWeight) * 100,
        rounded: Math.floor((a.weight / totalWeight) * 100)
      }));

      // Calculate how many points we need to distribute
      let remainder = 100 - normalizedWeights.reduce((sum, w) => sum + w.rounded, 0);

      // Sort by fractional part descending to distribute remainder fairly
      normalizedWeights.sort((a, b) => (b.exact - b.rounded) - (a.exact - a.rounded));

      // Distribute remainder points
      for (let i = 0; remainder > 0; i++, remainder--) {
        normalizedWeights[i % normalizedWeights.length].rounded++;
      }

      // Apply normalized weights back to assessments
      normalizedWeights.forEach((w, idx) => {
        assessments[idx].weight = w.rounded;
      });
    }

    return assessments;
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

    if (outline.assessments.length === 0) {
      errors.push('At least one assessment is required');
    }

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
