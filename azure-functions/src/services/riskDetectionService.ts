// Wave 2: Grade Intelligence System - Risk Detection Service
// Analyzes course performance and generates alerts for at-risk scenarios

import { GradeCalculationResult, Course, CourseAssessment, AssessmentMark, GradeRiskFlag } from '../types/grade';
import { getDatabase } from '@shared/db';

export class RiskDetectionService {
  /**
   * Analyze course for risk factors and create/update risk flags
   */
  static async analyzeCourseRisk(
    userId: string,
    courseId: string,
    gradeResult: GradeCalculationResult,
    course: Course,
    assessments: CourseAssessment[],
    marks: AssessmentMark[]
  ): Promise<GradeRiskFlag[]> {
    const risks: GradeRiskFlag[] = [];
    const db = await getDatabase();
    const now = new Date();

    // 1. Below target performance
    if (gradeResult.weightedAverage < (this.letterToNumeric(course.targetGrade || 'C') - 5)) {
      const existingRisk = await this.findRiskFlag(db, courseId, userId, 'below_target');
      
      if (!existingRisk) {
        const riskId = require('uuid').v4();
        await db.request()
          .input('id', riskId)
          .input('courseId', courseId)
          .input('userId', userId)
          .input('riskType', 'below_target')
          .input('severity', gradeResult.weightedAverage < 50 ? 'critical' : 'high')
          .input('currentValue', gradeResult.weightedAverage)
          .input('targetValue', this.letterToNumeric(course.targetGrade || 'C'))
          .input('description', `Current performance (${gradeResult.weightedAverage.toFixed(1)}%) is below target grade (${course.targetGrade || 'C'})`)
          .input('createdAt', now)
          .query(`
            INSERT INTO GradeRiskFlags 
            (id, courseId, userId, riskType, severity, currentValue, targetValue, description, resolved, createdAt)
            VALUES (@id, @courseId, @userId, @riskType, @severity, @currentValue, @targetValue, @description, 0, @createdAt)
          `);
      }

      risks.push({
        id: existingRisk?.id || require('uuid').v4(),
        courseId,
        userId,
        riskType: 'below_target',
        severity: gradeResult.weightedAverage < 50 ? 'critical' : 'high',
        currentValue: gradeResult.weightedAverage,
        targetValue: this.letterToNumeric(course.targetGrade || 'C'),
        description: `Current performance is below target`,
        resolved: false,
        createdAt: now
      });
    }

    // 2. Impossible target (can't achieve target even with 100%)
    if (gradeResult.riskFactors.includes('impossible_target')) {
      const existingRisk = await this.findRiskFlag(db, courseId, userId, 'impossible_target');
      
      if (!existingRisk) {
        const riskId = require('uuid').v4();
        await db.request()
          .input('id', riskId)
          .input('courseId', courseId)
          .input('userId', userId)
          .input('riskType', 'impossible_target')
          .input('severity', 'critical')
          .input('currentValue', gradeResult.projectedFinalGrade)
          .input('targetValue', this.letterToNumeric(course.targetGrade || 'C'))
          .input('description', `Target grade is mathematically impossible to achieve`)
          .input('createdAt', now)
          .query(`
            INSERT INTO GradeRiskFlags 
            (id, courseId, userId, riskType, severity, currentValue, targetValue, description, resolved, createdAt)
            VALUES (@id, @courseId, @userId, @riskType, @severity, @currentValue, @targetValue, @description, 0, @createdAt)
          `);
      }

      risks.push({
        id: existingRisk?.id || require('uuid').v4(),
        courseId,
        userId,
        riskType: 'impossible_target',
        severity: 'critical',
        currentValue: gradeResult.projectedFinalGrade,
        targetValue: this.letterToNumeric(course.targetGrade || 'C'),
        description: `Target grade is mathematically impossible to achieve`,
        resolved: false,
        createdAt: now
      });
    }

    // 3. Weak areas detected
    const weakAreas = GradeCalculationEngine.identifyWeakAreas(gradeResult.assessmentBreakdown);
    if (weakAreas.length > 0) {
      const existingRisk = await this.findRiskFlag(db, courseId, userId, 'weak_area');
      
      if (!existingRisk) {
        const riskId = require('uuid').v4();
        const weakAreaNames = weakAreas.map(a => a.name).join(', ');
        await db.request()
          .input('id', riskId)
          .input('courseId', courseId)
          .input('userId', userId)
          .input('riskType', 'weak_area')
          .input('severity', 'medium')
          .input('description', `Weak performance in: ${weakAreaNames}`)
          .input('createdAt', now)
          .query(`
            INSERT INTO GradeRiskFlags 
            (id, courseId, userId, riskType, severity, description, resolved, createdAt)
            VALUES (@id, @courseId, @userId, @riskType, @severity, @description, 0, @createdAt)
          `);
      }

      risks.push({
        id: existingRisk?.id || require('uuid').v4(),
        courseId,
        userId,
        riskType: 'weak_area',
        severity: 'medium',
        description: `Weak performance identified in: ${weakAreas.map(a => a.name).join(', ')}`,
        resolved: false,
        createdAt: now
      });
    }

    // 4. Failing trajectory (projected < 50)
    if (gradeResult.projectedFinalGrade < 50) {
      const existingRisk = await this.findRiskFlag(db, courseId, userId, 'failing_trajectory');
      
      if (!existingRisk) {
        const riskId = require('uuid').v4();
        await db.request()
          .input('id', riskId)
          .input('courseId', courseId)
          .input('userId', userId)
          .input('riskType', 'failing_trajectory')
          .input('severity', 'critical')
          .input('currentValue', gradeResult.projectedFinalGrade)
          .input('requiredValue', 50)
          .input('description', `Projected grade is below passing threshold`)
          .input('createdAt', now)
          .query(`
            INSERT INTO GradeRiskFlags 
            (id, courseId, userId, riskType, severity, currentValue, requiredValue, description, resolved, createdAt)
            VALUES (@id, @courseId, @userId, @riskType, @severity, @currentValue, @requiredValue, @description, 0, @createdAt)
          `);
      }

      risks.push({
        id: existingRisk?.id || require('uuid').v4(),
        courseId,
        userId,
        riskType: 'failing_trajectory',
        severity: 'critical',
        currentValue: gradeResult.projectedFinalGrade,
        requiredValue: 50,
        description: `Projected grade (${gradeResult.projectedFinalGrade.toFixed(1)}%) is below passing threshold`,
        resolved: false,
        createdAt: now
      });
    }

    // 5. High weight pending assessments
    if (gradeResult.remainingWeight > 30) {
      const existingRisk = await this.findRiskFlag(db, courseId, userId, 'high_weight_pending');
      
      if (!existingRisk) {
        const riskId = require('uuid').v4();
        await db.request()
          .input('id', riskId)
          .input('courseId', courseId)
          .input('userId', userId)
          .input('riskType', 'high_weight_pending')
          .input('severity', 'medium')
          .input('currentValue', gradeResult.remainingWeight)
          .input('description', `${gradeResult.remainingWeight.toFixed(0)}% of course grade depends on pending assessments`)
          .input('createdAt', now)
          .query(`
            INSERT INTO GradeRiskFlags 
            (id, courseId, userId, riskType, severity, currentValue, description, resolved, createdAt)
            VALUES (@id, @courseId, @userId, @riskType, @severity, @currentValue, @description, 0, @createdAt)
          `);
      }

      risks.push({
        id: existingRisk?.id || require('uuid').v4(),
        courseId,
        userId,
        riskType: 'high_weight_pending',
        severity: 'medium',
        currentValue: gradeResult.remainingWeight,
        description: `${gradeResult.remainingWeight.toFixed(0)}% of course grade depends on pending assessments`,
        resolved: false,
        createdAt: now
      });
    }

    // Create snapshot for historical tracking
    await this.createGradeSnapshot(db, userId, courseId, gradeResult);

    return risks;
  }

  /**
   * Find existing risk flag
   */
  private static async findRiskFlag(
    db: any,
    courseId: string,
    userId: string,
    riskType: string
  ): Promise<GradeRiskFlag | null> {
    const result = await db.request()
      .input('courseId', courseId)
      .input('userId', userId)
      .input('riskType', riskType)
      .query(`
        SELECT * FROM GradeRiskFlags 
        WHERE courseId = @courseId AND userId = @userId AND riskType = @riskType AND resolved = 0
      `);

    return result.recordset[0] || null;
  }

  /**
   * Create historical snapshot for tracking progress
   */
  private static async createGradeSnapshot(
    db: any,
    userId: string,
    courseId: string,
    gradeResult: GradeCalculationResult
  ): Promise<void> {
    const snapshotDate = new Date();
    const snapshotId = require('uuid').v4();

    await db.request()
      .input('id', snapshotId)
      .input('userId', userId)
      .input('courseId', courseId)
      .input('snapshotDate', snapshotDate)
      .input('currentAverage', gradeResult.currentAverage)
      .input('weightedAverage', gradeResult.weightedAverage)
      .input('projectedFinalGrade', gradeResult.projectedFinalGrade)
      .input('remainingWeight', gradeResult.remainingWeight)
      .input('passLikelihood', gradeResult.passLikelihood)
      .input('createdAt', snapshotDate)
      .query(`
        INSERT INTO GradeSnapshots
        (id, userId, courseId, snapshotDate, currentAverage, weightedAverage, projectedFinalGrade, remainingWeight, passLikelihood, createdAt)
        VALUES (@id, @userId, @courseId, @snapshotDate, @currentAverage, @weightedAverage, @projectedFinalGrade, @remainingWeight, @passLikelihood, @createdAt)
      `)
      .catch(() => {
        // Ignore constraint violations (duplicate snapshot for same day)
      });
  }

  /**
   * Convert letter grade to numeric
   */
  private static letterToNumeric(letter: string): number {
    const gradeMap: Record<string, number> = {
      'A': 90, 'A+': 95,
      'B': 80, 'B+': 85,
      'C': 70, 'C+': 75,
      'D': 60, 'D+': 65,
      'F': 0, 'E': 40
    };
    return gradeMap[letter.toUpperCase()] || 70;
  }

  /**
   * Resolve risk flag (mark as resolved when risk is mitigated)
   */
  static async resolveRiskFlag(riskFlagId: string): Promise<void> {
    const db = await getDatabase();
    const now = new Date();

    await db.request()
      .input('riskFlagId', riskFlagId)
      .input('resolvedAt', now)
      .query(`
        UPDATE GradeRiskFlags 
        SET resolved = 1, resolvedAt = @resolvedAt
        WHERE id = @riskFlagId
      `);
  }
}

// Import GradeCalculationEngine for weak areas detection
import { GradeCalculationEngine } from './gradeCalculationEngine';
