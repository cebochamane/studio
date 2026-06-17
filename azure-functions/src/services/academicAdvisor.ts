// Wave 2: Grade Intelligence System - AI Academic Advisor
// Generates personalized study recommendations based on grade performance

import { GradeCalculationResult, AcademicAdvice, Course, AssessmentBreakdown } from '../types/grade';
import { getDatabase } from '@shared/db';

export class AcademicAdvisor {
  /**
   * Generate study recommendations for a course based on performance
   */
  static async generateAdvice(
    userId: string,
    course: Course,
    gradeResult: GradeCalculationResult
  ): Promise<AcademicAdvice[]> {
    const advice: AcademicAdvice[] = [];
    const db = await getDatabase();
    const now = new Date();

    // 1. Weak area focus recommendation
    if (gradeResult.riskFactors.includes('weak_area')) {
      const weakAreas = gradeResult.assessmentBreakdown
        .filter(a => a.marksPercentage && a.marksPercentage < gradeResult.weightedAverage - 10)
        .map(a => ({ name: a.name, percentage: a.marksPercentage, type: a.type }));

      if (weakAreas.length > 0) {
        const adviceId = require('uuid').v4();
        const actionItems = [
          `Schedule focused study sessions for: ${weakAreas.map(a => a.name).join(', ')}`,
          `Review lecture notes and textbook sections related to weak areas`,
          `Practice problems and past exams focusing on weak topics`,
          `Form study group to discuss difficult concepts`,
          `Attend office hours to get clarification on weak areas`
        ];

        const adviceRecord: AcademicAdvice = {
          id: adviceId,
          userId,
          courseId: course.id,
          adviceType: 'weak_area_focus',
          priority: 1,
          title: `Strengthen Performance in ${weakAreas[0].name}`,
          content: `You're underperforming in ${weakAreas.map(a => `${a.name} (${a.percentage?.toFixed(1)}%)`).join(', ')}. 
          These areas are pulling down your overall grade. Focus your study efforts here to improve course performance.`,
          actionItems,
          dismissed: false,
          generatedAt: now,
          createdAt: now,
          updatedAt: now
        };

        await this.saveAdvice(db, adviceRecord);
        advice.push(adviceRecord);
      }
    }

    // 2. Target grade realism advice
    if (gradeResult.riskFactors.includes('impossible_target')) {
      const adviceId = require('uuid').v4();
      const actionItems = [
        `Consider adjusting your target grade to a more realistic goal`,
        `Current trajectory suggests maximum possible: ${gradeResult.projectedFinalGrade.toFixed(1)}%`,
        `Focus on achieving current trajectory or negotiate grade boundary with lecturer`,
        `If target is critical, create intensive study plan for remaining assessments`
      ];

      const adviceRecord: AcademicAdvice = {
        id: adviceId,
        userId,
        courseId: course.id,
        adviceType: 'grade_realism',
        priority: 1,
        title: `Reassess Grade Target for ${course.name}`,
        content: `Your target grade of ${course.targetGrade || 'C'} is mathematically impossible to achieve given current performance. 
        Your projected maximum is ${gradeResult.projectedFinalGrade.toFixed(1)}%. Consider adjusting your goal.`,
        actionItems,
        dismissed: false,
        generatedAt: now,
        createdAt: now,
        updatedAt: now
      };

      await this.saveAdvice(db, adviceRecord);
      advice.push(adviceRecord);
    }

    // 3. Intensive study recommendation
    if (gradeResult.riskFactors.includes('failing_trajectory')) {
      const adviceId = require('uuid').v4();
      const requiredScore = gradeResult.requiredScoreForTarget;
      const actionItems = [
        `Immediate action required: Projected grade is below passing (${gradeResult.projectedFinalGrade.toFixed(1)}%)`,
        `Need to score at least ${requiredScore.toFixed(1)}% on remaining assessments to pass`,
        `Create daily study schedule: 2+ hours per day on course material`,
        `Attend all remaining classes and seek additional tutoring`,
        `Form emergency study group with classmates`,
        `Consult with lecturer about grade improvement options`
      ];

      const adviceId2 = require('uuid').v4();
      const adviceRecord: AcademicAdvice = {
        id: adviceId2,
        userId,
        courseId: course.id,
        adviceType: 'emergency_intervention',
        priority: 1,
        title: `URGENT: Grade Recovery Plan Needed`,
        content: `Your projected grade (${gradeResult.projectedFinalGrade.toFixed(1)}%) is below passing. Immediate intervention is required. 
        You need to score at least ${requiredScore.toFixed(1)}% on remaining assessments to reach a passing grade.`,
        actionItems,
        dismissed: false,
        generatedAt: now,
        createdAt: now,
        updatedAt: now
      };

      await this.saveAdvice(db, adviceRecord);
      advice.push(adviceRecord);
    }

    // 4. Study strategy based on assessment types
    const assessmentTypes = new Map<string, number>();
    gradeResult.assessmentBreakdown.forEach(a => {
      if (a.status === 'pending') {
        assessmentTypes.set(a.type, (assessmentTypes.get(a.type) || 0) + a.weight);
      }
    });

    if (assessmentTypes.size > 0) {
      const adviceId = require('uuid').v4();
      const actionItems: string[] = [];

      assessmentTypes.forEach((weight, type) => {
        if (type === 'exam') {
          actionItems.push(`Exam preparation (${weight}% weight): Practice past exam papers, time management drills, formula review`);
        } else if (type === 'assignment') {
          actionItems.push(`Assignment completion (${weight}% weight): Start early, use library resources, draft multiple revisions`);
        } else if (type === 'project') {
          actionItems.push(`Project work (${weight}% weight): Establish timeline, divide into milestones, peer review stages`);
        } else if (type === 'quiz') {
          actionItems.push(`Quiz preparation (${weight}% weight): Weekly review sessions, practice questions, concept mapping`);
        } else if (type === 'practical') {
          actionItems.push(`Practical work (${weight}% weight): Lab technique practice, safety protocols, documentation standards`);
        }
      });

      const adviceRecord: AcademicAdvice = {
        id: adviceId,
        userId,
        courseId: course.id,
        adviceType: 'study_strategy',
        priority: 2,
        title: `Tailored Study Strategy for ${course.name}`,
        content: `Based on your remaining assessments, here's a customized study approach optimized for success.`,
        actionItems,
        dismissed: false,
        generatedAt: now,
        createdAt: now,
        updatedAt: now
      };

      await this.saveAdvice(db, adviceRecord);
      advice.push(adviceRecord);
    }

    // 5. Time management advice for high-weight pending
    if (gradeResult.remainingWeight > 30) {
      const adviceId = require('uuid').v4();
      const pendingCount = gradeResult.assessmentBreakdown.filter(a => a.status === 'pending').length;
      const actionItems = [
        `You have ${pendingCount} assessments worth ${gradeResult.remainingWeight.toFixed(0)}% of final grade remaining`,
        `Create detailed timeline: work backwards from due dates to allocate study time`,
        `Prioritize high-weight assessments`,
        `Break large projects into weekly milestones`,
        `Track completion status weekly to stay on schedule`,
        `Build in buffer time for unexpected challenges`
      ];

      const adviceRecord: AcademicAdvice = {
        id: adviceId,
        userId,
        courseId: course.id,
        adviceType: 'time_management',
        priority: 2,
        title: `Time Management for Remaining Assessments`,
        content: `With ${gradeResult.remainingWeight.toFixed(0)}% of your grade still to be determined, strategic time management is critical.`,
        actionItems,
        dismissed: false,
        generatedAt: now,
        createdAt: now,
        updatedAt: now
      };

      await this.saveAdvice(db, adviceRecord);
      advice.push(adviceRecord);
    }

    // 6. On-track positive reinforcement
    if (gradeResult.isOnTrack && gradeResult.riskFactors.length === 0) {
      const adviceId = require('uuid').v4();
      const actionItems = [
        `Maintain current study habits - they're working!`,
        `Continue consistent preparation before class`,
        `Keep up with assignments and deadlines`,
        `Review notes regularly to reinforce learning`,
        `Help classmates: teaching others deepens your understanding`
      ];

      const adviceRecord: AcademicAdvice = {
        id: adviceId,
        userId,
        courseId: course.id,
        adviceType: 'positive_reinforcement',
        priority: 3,
        title: `Great Progress! Stay on Track`,
        content: `You're performing well in ${course.name}. Your projected grade of ${gradeResult.projectedFinalGrade.toFixed(1)}% puts you on track for your target of ${course.targetGrade}. Keep up the good work!`,
        actionItems,
        dismissed: false,
        generatedAt: now,
        createdAt: now,
        updatedAt: now
      };

      await this.saveAdvice(db, adviceRecord);
      advice.push(adviceRecord);
    }

    return advice;
  }

  /**
   * Save academic advice to database
   */
  private static async saveAdvice(db: any, advice: AcademicAdvice): Promise<void> {
    const actionItemsJson = JSON.stringify(advice.actionItems || []);

    await db.request()
      .input('id', advice.id)
      .input('userId', advice.userId)
      .input('courseId', advice.courseId)
      .input('adviceType', advice.adviceType)
      .input('priority', advice.priority)
      .input('title', advice.title)
      .input('content', advice.content)
      .input('actionItems', actionItemsJson)
      .input('generatedAt', advice.generatedAt)
      .input('createdAt', advice.createdAt)
      .query(`
        INSERT INTO AcademicAdvice
        (id, userId, courseId, adviceType, priority, title, content, actionItems, dismissed, generatedAt, createdAt, updatedAt)
        VALUES (@id, @userId, @courseId, @adviceType, @priority, @title, @content, @actionItems, 0, @generatedAt, @createdAt, @createdAt)
      `)
      .catch(err => {
        // Log but don't fail if duplicate advice
        console.log('Advice already exists or error saving:', err.message);
      });
  }

  /**
   * Dismiss advice (user has seen and acknowledged)
   */
  static async dismissAdvice(adviceId: string): Promise<void> {
    const db = await getDatabase();

    await db.request()
      .input('adviceId', adviceId)
      .input('updatedAt', new Date())
      .query(`
        UPDATE AcademicAdvice 
        SET dismissed = 1, updatedAt = @updatedAt
        WHERE id = @adviceId
      `);
  }

  /**
   * Get all active advice for user
   */
  static async getUserAdvice(userId: string): Promise<AcademicAdvice[]> {
    const db = await getDatabase();

    const result = await db.request()
      .input('userId', userId)
      .query(`
        SELECT * FROM AcademicAdvice 
        WHERE userId = @userId AND dismissed = 0
        ORDER BY priority ASC, generatedAt DESC
      `);

    return result.recordset.map((r: any) => ({
      ...r,
      actionItems: r.actionItems ? JSON.parse(r.actionItems) : []
    }));
  }

  /**
   * Get advice for specific course
   */
  static async getCourseAdvice(userId: string, courseId: string): Promise<AcademicAdvice[]> {
    const db = await getDatabase();

    const result = await db.request()
      .input('userId', userId)
      .input('courseId', courseId)
      .query(`
        SELECT * FROM AcademicAdvice 
        WHERE userId = @userId AND courseId = @courseId AND dismissed = 0
        ORDER BY priority ASC, generatedAt DESC
      `);

    return result.recordset.map((r: any) => ({
      ...r,
      actionItems: r.actionItems ? JSON.parse(r.actionItems) : []
    }));
  }
}
