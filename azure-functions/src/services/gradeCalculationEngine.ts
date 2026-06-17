// Wave 2: Grade Intelligence System - Grade Calculation Engine
// Handles all grade computations, forecasting, and risk detection

import { 
  AssessmentMark, 
  CourseAssessment, 
  GradeCalculationResult, 
  AssessmentBreakdown,
  Course 
} from '../types/grade';

export class GradeCalculationEngine {
  /**
   * Calculate comprehensive grade metrics for a course
   */
  static calculateCourseGrades(
    course: Course,
    assessments: CourseAssessment[],
    marks: AssessmentMark[]
  ): GradeCalculationResult {
    const breakdown = this.buildAssessmentBreakdown(assessments, marks);
    const gradedAssessments = breakdown.filter(a => a.marksPercentage !== undefined);
    
    // Current average — weighted by assessment weight (matches Python engine.py).
    // Formula: sum(marksPercentage * weight/100) / sum(weight/100)
    const totalGradedWeight = gradedAssessments.reduce((sum, a) => sum + a.weight, 0);
    const currentAverage = totalGradedWeight > 0
      ? gradedAssessments.reduce((sum, a) => sum + (a.marksPercentage || 0) * (a.weight / 100), 0) / (totalGradedWeight / 100)
      : 0;

    // Weighted average (same as currentAverage when using weighted formula)
    const weightedAverage = currentAverage;

    // Remaining weight and assessments
    const remainingAssessments = breakdown.filter(a => a.marksPercentage === undefined);
    const remainingWeight = remainingAssessments.reduce((sum, a) => sum + a.weight, 0);

    // Projected final grade: weighted average of graded + assume average performance on remaining
    const projectedFinalGrade = this.calculateProjectedGrade(
      breakdown,
      weightedAverage,
      currentAverage,
      remainingAssessments
    );

    // Required score for target grade
    const targetGrade = course.targetGrade ? this.letterToNumeric(course.targetGrade) : 70;
    const requiredScoreForTarget = this.calculateRequiredScore(
      breakdown,
      targetGrade,
      remainingAssessments
    );

    // Pass likelihood (assuming 50% = pass)
    const passLikelihood = projectedFinalGrade >= 50 ? 100 : (projectedFinalGrade / 50) * 100;

    // Remaining marks to distribute
    const remainingMarks = remainingWeight > 0
      ? (requiredScoreForTarget - weightedAverage) * (remainingWeight / 100)
      : 0;

    // Risk factors
    const riskFactors = this.identifyRiskFactors(
      breakdown,
      weightedAverage,
      projectedFinalGrade,
      targetGrade,
      remainingAssessments
    );

    const isOnTrack = projectedFinalGrade >= targetGrade && remainingWeight > 0;

    return {
      currentAverage,
      weightedAverage,
      projectedFinalGrade,
      remainingWeight,
      remainingMarks: Math.max(0, remainingMarks),
      requiredScoreForTarget: Math.max(0, Math.min(100, requiredScoreForTarget)),
      passLikelihood,
      assessmentBreakdown: breakdown,
      isOnTrack,
      riskFactors
    };
  }

  /**
   * Build assessment breakdown with contribution to grade
   */
  private static buildAssessmentBreakdown(
    assessments: CourseAssessment[],
    marks: AssessmentMark[]
  ): AssessmentBreakdown[] {
    return assessments.map(assessment => {
      const mark = marks.find(m => m.assessmentId === assessment.id);
      const percentage = mark?.marksPercentage;
      
      return {
        assessmentId: assessment.id,
        name: assessment.name,
        type: assessment.assessmentType,
        weight: assessment.weight,
        marksObtained: mark?.marksObtained,
        marksPercentage: percentage,
        status: mark ? 'graded' : assessment.status,
        contributionToGrade: percentage ? (percentage * assessment.weight) / 100 : undefined
      };
    });
  }

  /**
   * Calculate projected final grade.
   * Matches Python engine.py: projected_final = weighted_score + (expected_future * remaining_weight / 100)
   * where weighted_score = sum(marksPercentage * weight/100) for graded assessments.
   */
  private static calculateProjectedGrade(
    breakdown: AssessmentBreakdown[],
    weightedAverage: number,
    currentAverage: number,
    remainingAssessments: AssessmentBreakdown[]
  ): number {
    const gradedWeight = breakdown.reduce((sum, a) => {
      return a.marksPercentage !== undefined ? sum + a.weight : sum;
    }, 0);

    const remainingWeight = remainingAssessments.reduce((sum, a) => sum + a.weight, 0);

    // Weighted contribution from graded assessments (0-100 scale)
    const weightedScore = breakdown
      .filter(a => a.marksPercentage !== undefined)
      .reduce((sum, a) => sum + (a.marksPercentage || 0) * (a.weight / 100), 0);

    // Assume student scores their current average on remaining (or 75 if no marks yet)
    const expectedFutureScore = currentAverage > 0 ? currentAverage : 75;

    return weightedScore + (expectedFutureScore * remainingWeight / 100);
  }

  /**
   * Calculate the score needed on remaining assessments to achieve target grade
   */
  private static calculateRequiredScore(
    breakdown: AssessmentBreakdown[],
    targetGrade: number,
    remainingAssessments: AssessmentBreakdown[]
  ): number {
    if (remainingAssessments.length === 0) {
      return targetGrade;
    }

    const gradedContribution = breakdown
      .filter(a => a.marksPercentage !== undefined)
      .reduce((sum, a) => sum + (a.contributionToGrade || 0), 0);

    const remainingWeight = remainingAssessments.reduce((sum, a) => sum + a.weight, 0);

    if (remainingWeight === 0) {
      return targetGrade;
    }

    // Required remaining contribution
    const requiredRemaining = (targetGrade * 100 - gradedContribution * 100) / remainingWeight;
    
    return Math.max(0, requiredRemaining);
  }

  /**
   * Identify risk factors in course performance
   */
  private static identifyRiskFactors(
    breakdown: AssessmentBreakdown[],
    weightedAverage: number,
    projectedGrade: number,
    targetGrade: number,
    remainingAssessments: AssessmentBreakdown[]
  ): string[] {
    const risks: string[] = [];

    // Below target
    if (weightedAverage < targetGrade && weightedAverage > 0) {
      risks.push('below_target');
    }

    // Weak areas (assessments significantly below average)
    const lowPerformingAssessments = breakdown.filter(
      a => a.marksPercentage && a.marksPercentage < weightedAverage - 10
    );
    if (lowPerformingAssessments.length > 0) {
      risks.push('weak_area');
    }

    // Impossible target (can't achieve target even with 100% on remaining)
    if (remainingAssessments.length > 0) {
      const maxPossible = (weightedAverage * (100 - remainingAssessments.reduce((s, a) => s + a.weight, 0))) / 100 + 
                         remainingAssessments.reduce((s, a) => s + a.weight, 0);
      if (maxPossible < targetGrade) {
        risks.push('impossible_target');
      }
    }

    // Failing trajectory (projected < 50)
    if (projectedGrade < 50) {
      risks.push('failing_trajectory');
    }

    // High weight pending (large assessments not yet graded)
    const highWeightRemaining = remainingAssessments.reduce((sum, a) => sum + a.weight, 0);
    if (highWeightRemaining > 30) {
      risks.push('high_weight_pending');
    }

    return risks;
  }

  /**
   * Convert letter grade to numeric (0-100)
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
   * Identify weak areas where student is underperforming
   */
  static identifyWeakAreas(breakdown: AssessmentBreakdown[]): AssessmentBreakdown[] {
    const avg = breakdown
      .filter(a => a.marksPercentage !== undefined)
      .reduce((sum, a) => sum + (a.marksPercentage || 0), 0) / 
      breakdown.filter(a => a.marksPercentage !== undefined).length;

    return breakdown.filter(a => a.marksPercentage && a.marksPercentage < avg - 10);
  }

  /**
   * Get assessment completion status
   */
  static getCompletionStatus(breakdown: AssessmentBreakdown[]): {
    completed: number;
    total: number;
    percentage: number;
  } {
    const total = breakdown.length;
    const completed = breakdown.filter(a => a.marksPercentage !== undefined).length;
    return {
      completed,
      total,
      percentage: total > 0 ? (completed / total) * 100 : 0
    };
  }

  /**
   * Calculate semester GPA (if multiple courses)
   */
  static calculateSemesterGPA(courseGrades: GradeCalculationResult[], courseCredits: number[]): number {
    if (courseGrades.length === 0) return 0;
    
    const totalWeight = courseCredits.reduce((a, b) => a + b, 0);
    if (totalWeight === 0) return 0;

    const weightedSum = courseGrades.reduce((sum, grade, i) => {
      return sum + (this.numericToGPA(grade.projectedFinalGrade) * (courseCredits[i] || 0));
    }, 0);

    return weightedSum / totalWeight;
  }

  /**
   * Convert numeric grade to GPA scale (0-4)
   */
  private static numericToGPA(numeric: number): number {
    if (numeric >= 90) return 4.0;
    if (numeric >= 80) return 3.5;
    if (numeric >= 70) return 3.0;
    if (numeric >= 60) return 2.5;
    if (numeric >= 50) return 2.0;
    return 0;
  }

  // ── High School Methods ──────────────────────────────────────────

  /**
   * Calculate simple weighted subject average (percentage-based, no GPA).
   * Same math as calculateCourseGrades but named for high school context.
   */
  static calculateSubjectAverage(
    assessments: CourseAssessment[],
    marks: AssessmentMark[]
  ): { currentAverage: number; remainingWeight: number; projectedFinal: number } {
    const breakdown = this.buildAssessmentBreakdown(assessments, marks);
    const graded = breakdown.filter(a => a.marksPercentage !== undefined);
    const remaining = breakdown.filter(a => a.marksPercentage === undefined);

    const totalGradedWeight = graded.reduce((sum, a) => sum + a.weight, 0);
    const currentAverage = totalGradedWeight > 0
      ? graded.reduce((sum, a) => sum + (a.marksPercentage || 0) * (a.weight / 100), 0) / (totalGradedWeight / 100)
      : 0;

    const remainingWeight = remaining.reduce((sum, a) => sum + a.weight, 0);
    const expectedFuture = currentAverage > 0 ? currentAverage : 75;
    const weightedScore = graded.reduce((sum, a) => sum + (a.marksPercentage || 0) * (a.weight / 100), 0);
    const projectedFinal = weightedScore + (expectedFuture * remainingWeight / 100);

    return { currentAverage, remainingWeight, projectedFinal };
  }

  /**
   * Calculate term average across multiple subjects.
   */
  static calculateTermAverage(
    subjectAverages: Array<{ subjectId: string; average: number; weight?: number }>
  ): number {
    if (subjectAverages.length === 0) return 0;
    const total = subjectAverages.reduce((sum, s) => sum + s.average * (s.weight || 1), 0);
    const weightSum = subjectAverages.reduce((sum, s) => sum + (s.weight || 1), 0);
    return weightSum > 0 ? total / weightSum : 0;
  }

  /**
   * Calculate annual average across all terms.
   */
  static calculateAnnualAverage(
    termAverages: Array<{ term: string; average: number; weight?: number }>
  ): number {
    if (termAverages.length === 0) return 0;
    const total = termAverages.reduce((sum, t) => sum + t.average * (t.weight || 1), 0);
    const weightSum = termAverages.reduce((sum, t) => sum + (t.weight || 1), 0);
    return weightSum > 0 ? total / weightSum : 0;
  }

  /**
   * South African high school achievement level labels.
   */
  static getAchievementLevel(percentage: number): string {
    if (percentage >= 90) return 'Outstanding (7)';
    if (percentage >= 80) return 'Meritorious (6)';
    if (percentage >= 70) return 'Substantial (5)';
    if (percentage >= 60) return 'Adequate (4)';
    if (percentage >= 50) return 'Moderate (3)';
    if (percentage >= 40) return 'Elementary (2)';
    if (percentage >= 30) return 'Not achieved (1)';
    return 'Not achieved (0)';
  }

  /**
   * Convert percentage to APS rating (1-7 scale).
   */
  static percentageToAPSLevel(percentage: number): number {
    if (percentage >= 90) return 7;
    if (percentage >= 80) return 6;
    if (percentage >= 70) return 5;
    if (percentage >= 60) return 4;
    if (percentage >= 50) return 3;
    if (percentage >= 40) return 2;
    if (percentage >= 30) return 1;
    return 0;
  }
}
