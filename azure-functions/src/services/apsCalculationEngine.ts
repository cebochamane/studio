// APS Calculation Engine — South African Admission Point Score
// Converts subject percentages to APS scale and tracks university admission readiness.
// Standard SA APS: 7 = 90-100%, 6 = 80-89%, 5 = 70-79%, 4 = 60-69%, 3 = 50-59%, 2 = 40-49%, 1 = 30-39%, 0 = 0-29%

export interface APSSubject {
  subject: string;
  percentage: number;
}

export interface APSResult {
  subjects: Array<{
    subject: string;
    percentage: number;
    apsLevel: number;
  }>;
  totalAPS: number;
  subjectCount: number;
  maxAPS: number;
}

export interface APSProjection {
  currentAPS: number;
  projectedAPS: number;
  gap: number;
  isOnTrack: boolean;
}

export interface AdmissionRequirement {
  institutionName: string;
  programmeName: string;
  minAPS: number;
  minMaths: number | null;
  minEnglish: number | null;
  minScience: number | null;
}

export interface AdmissionReadiness {
  requirement: AdmissionRequirement;
  isEligible: boolean;
  apsGap: number;
  subjectGaps: Array<{ subject: string; required: number; current: number | null }>;
  readinessPercent: number;
}

export class APSEngine {
  /**
   * Convert a percentage to APS level (0-7).
   */
  static percentageToLevel(percentage: number): number {
    if (percentage >= 90) return 7;
    if (percentage >= 80) return 6;
    if (percentage >= 70) return 5;
    if (percentage >= 60) return 4;
    if (percentage >= 50) return 3;
    if (percentage >= 40) return 2;
    if (percentage >= 30) return 1;
    return 0;
  }

  /**
   * Calculate total APS from a list of subjects with percentages.
   * Max APS = number_of_subjects * 7 (typically 7 subjects x 7 = 49).
   */
  static calculateAPS(marks: APSSubject[]): APSResult {
    const subjects = marks.map(m => ({
      subject: m.subject,
      percentage: Math.max(0, Math.min(100, m.percentage)),
      apsLevel: this.percentageToLevel(m.percentage),
    }));

    const totalAPS = subjects.reduce((sum, s) => sum + s.apsLevel, 0);

    return {
      subjects,
      totalAPS,
      subjectCount: subjects.length,
      maxAPS: subjects.length * 7,
    };
  }

  /**
   * Project final APS assuming current trajectory continues.
   * Uses current subject averages and optionally factors in remaining assessments.
   */
  static getProjectedAPS(
    currentMarks: APSSubject[],
    _remainingAssessments?: Array<{ subject: string; weight: number }>
  ): APSProjection {
    const current = this.calculateAPS(currentMarks);
    const currentAPS = current.totalAPS;

    // Simple projection: assume current performance holds
    // In future, could weight remaining assessments to improve projection
    const projectedAPS = currentAPS;
    const gap = 0; // No target set yet

    return {
      currentAPS,
      projectedAPS,
      gap,
      isOnTrack: true,
    };
  }

  /**
   * Calculate the APS gap between projected and target.
   */
  static getAPSGap(projectedAPS: number, targetAPS: number): number {
    return Math.max(0, targetAPS - projectedAPS);
  }

  /**
   * Assess admission readiness against a specific university requirement.
   */
  static getAdmissionReadiness(
    currentMarks: APSSubject[],
    requirements: AdmissionRequirement
  ): AdmissionReadiness {
    const aps = this.calculateAPS(currentMarks);
    const apsGap = Math.max(0, requirements.minAPS - aps.totalAPS);

    // Check subject-specific requirements
    const subjectGaps: Array<{ subject: string; required: number; current: number | null }> = [];

    if (requirements.minMaths !== null) {
      const mathsMark = currentMarks.find(m =>
        m.subject.toLowerCase().includes('math') || m.subject.toLowerCase().includes('wiskunde')
      );
      subjectGaps.push({
        subject: 'Mathematics',
        required: requirements.minMaths,
        current: mathsMark ? mathsMark.percentage : null,
      });
    }

    if (requirements.minEnglish !== null) {
      const englishMark = currentMarks.find(m =>
        m.subject.toLowerCase().includes('english') || m.subject.toLowerCase().includes('engels')
      );
      subjectGaps.push({
        subject: 'English',
        required: requirements.minEnglish,
        current: englishMark ? englishMark.percentage : null,
      });
    }

    if (requirements.minScience !== null) {
      const scienceMark = currentMarks.find(m =>
        m.subject.toLowerCase().includes('science') ||
        m.subject.toLowerCase().includes('physics') ||
        m.subject.toLowerCase().includes('chemistry') ||
        m.subject.toLowerCase().includes('biologie')
      );
      subjectGaps.push({
        subject: 'Science',
        required: requirements.minScience,
        current: scienceMark ? scienceMark.percentage : null,
      });
    }

    // Calculate overall readiness
    const totalChecks = 1 + subjectGaps.length; // APS + subject requirements
    let passedChecks = 0;

    if (apsGap === 0) passedChecks++;
    for (const sg of subjectGaps) {
      if (sg.current !== null && sg.current >= sg.required) passedChecks++;
    }

    const isEligible = apsGap === 0 && subjectGaps.every(sg => sg.current !== null && sg.current >= sg.required);
    const readinessPercent = totalChecks > 0 ? (passedChecks / totalChecks) * 100 : 0;

    return {
      requirement: requirements,
      isEligible,
      apsGap,
      subjectGaps,
      readinessPercent,
    };
  }
}
