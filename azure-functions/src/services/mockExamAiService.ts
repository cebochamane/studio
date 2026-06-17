// Mock Exam AI Service — AI-powered exam paper generation from course knowledge
// Generates structured exam papers mirroring course assessment weightings.

import { v4 as uuidv4 } from 'uuid';
import { executeDb, queryDb, queryOneDb } from '@shared/db';
import { generateMockExamPaper, AIMockExamQuestion } from '@shared/ai';
import { CourseKnowledgeService } from './courseKnowledgeService';

interface GenerateMockExamOptions {
  difficulty?: string;
  weakTopics?: string[];
}

interface ExamSection {
  section: string;
  title: string;
  marksPerQuestion: number;
  questions: Array<{
    id: string;
    question: string;
    marks: number;
    options?: string[];
    correctAnswer?: string;
    guidance?: string;
  }>;
}

interface GeneratedExam {
  id: string;
  title: string;
  sections: ExamSection[];
  totalMarks: number;
  timingRecommendation: string;
  createdAt: string;
}

export class MockExamAiService {
  /**
   * Generate a full mock exam paper for a course.
   * Mirrors course assessment structure (weights, types).
   */
  static async generateForCourse(
    userId: string,
    courseId: string,
    options: GenerateMockExamOptions = {}
  ): Promise<GeneratedExam> {
    // Get course knowledge
    const content = await CourseKnowledgeService.getKnowledgeForCourse(userId, courseId);
    if (!content || content.length < 200) {
      throw new Error('Insufficient course content for mock exam generation. Upload notes or lectures first.');
    }

    // Get course assessments for structure
    const assessments = await queryDb<{ name: string; assessmentType: string; weight: number }>(
      `SELECT name, assessmentType, weight FROM CourseAssessments WHERE courseId = @courseId`,
      { courseId }
    );

    // If no assessments defined, use default structure
    const assessmentStructure = assessments.length > 0
      ? assessments.map(a => ({ name: a.name, type: a.assessmentType, weight: a.weight }))
      : [
          { name: 'MCQ Section', type: 'quiz', weight: 30 },
          { name: 'Short Answer Section', type: 'assignment', weight: 40 },
          { name: 'Essay Section', type: 'exam', weight: 30 },
        ];

    // Generate exam paper via AI
    const aiQuestions = await generateMockExamPaper(
      content,
      assessmentStructure,
      options.difficulty || 'medium',
      options.weakTopics
    );

    if (aiQuestions.length === 0) {
      throw new Error('Failed to generate exam questions. Try again with more course content.');
    }

    // Structure into sections
    const exam = this.buildExamStructure(aiQuestions, courseId);

    // Save to MockTests table
    const now = new Date().toISOString();
    const mockTestId = uuidv4();
    const courseName = await this.getCourseName(courseId);
    const title = `${courseName} — Mock Exam`;

    await executeDb(
      `INSERT INTO MockTests (id, userId, folder, title, notes, difficulty, mode, generatedJson, createdAt, updatedAt)
       VALUES (@id, @userId, @folder, @title, @notes, @difficulty, @mode, @generatedJson, @createdAt, @updatedAt)`,
      {
        id: mockTestId,
        userId,
        folder: courseId,
        title: `${courseName} — Mock Exam`,
        notes: `AI-generated mock exam. Total marks: ${exam.totalMarks}. ${exam.timingRecommendation}`,
        difficulty: options.difficulty || 'medium',
        mode: 'mixed',
        generatedJson: JSON.stringify(exam),
        createdAt: now,
        updatedAt: now,
      }
    );

    return { id: mockTestId, title, ...exam, createdAt: now };
  }

  /**
   * Get a saved mock exam by ID.
   */
  static async getExam(userId: string, examId: string): Promise<GeneratedExam | null> {
    const record = await queryOneDb<{ generatedJson: string; title: string; createdAt: string }>(
      `SELECT generatedJson, title, createdAt FROM MockTests WHERE id = @examId AND userId = @userId`,
      { examId, userId }
    );

    if (!record?.generatedJson) return null;

    try {
      const parsed = JSON.parse(record.generatedJson);
      return { id: examId, ...parsed, createdAt: record.createdAt };
    } catch {
      return null;
    }
  }

  // ── Private helpers ──────────────────────────────────────────────

  private static buildExamStructure(
    questions: AIMockExamQuestion[],
    courseId: string
  ): { sections: ExamSection[]; totalMarks: number; timingRecommendation: string } {
    const sectionA: ExamSection = {
      section: 'A',
      title: 'Multiple Choice Questions',
      marksPerQuestion: 1,
      questions: [],
    };
    const sectionB: ExamSection = {
      section: 'B',
      title: 'Short Answer Questions',
      marksPerQuestion: 5,
      questions: [],
    };
    const sectionC: ExamSection = {
      section: 'C',
      title: 'Essay / Long Answer Questions',
      marksPerQuestion: 10,
      questions: [],
    };

    for (const q of questions) {
      const qId = uuidv4();
      const entry = {
        id: qId,
        question: q.question,
        marks: q.marks || (q.section === 'A' ? 1 : q.section === 'B' ? 5 : 10),
        options: q.options,
        correctAnswer: q.correctAnswer,
        guidance: q.guidance,
      };

      switch (q.section) {
        case 'A':
          sectionA.questions.push(entry);
          break;
        case 'B':
          sectionB.questions.push(entry);
          break;
        case 'C':
          sectionC.questions.push(entry);
          break;
      }
    }

    const sections = [sectionA, sectionB, sectionC].filter(s => s.questions.length > 0);
    const totalMarks = sections.reduce((sum, s) =>
      sum + s.questions.reduce((qSum, q) => qSum + q.marks, 0), 0
    );

    // Timing recommendation: ~1.5 minutes per mark
    const minutes = Math.ceil(totalMarks * 1.5);
    const timingRecommendation = `Recommended time: ${minutes} minutes (${Math.ceil(minutes / 60)}h ${minutes % 60}m)`;

    return { sections, totalMarks, timingRecommendation };
  }

  private static async getCourseName(courseId: string): Promise<string> {
    const course = await queryOneDb<{ name: string }>(
      'SELECT name FROM Courses WHERE id = @courseId',
      { courseId }
    );
    return course?.name || 'Course';
  }
}
