// Perception Engine - 3-layer academic intelligence output
// Transforms raw grade metrics into descriptive, interpretive, and prescriptive layers.
// All template-based (no AI call) for speed and determinism.

export interface PerceptionInput {
  currentAverage: number;
  accountedWeight: number;
  remainingWeight: number;
  projectedFinal: number;
  passProbability: number; // 0-100
  requiredForTarget: number | null;
  targetGrade: number;
  /** Previous snapshot average for trajectory (null if first) */
  previousAverage: number | null;
  /** Remaining ungraded assessment names + weights */
  remainingAssessments: Array<{ name: string; weight: number }>;
  /** Education level for narrative adaptation */
  educationLevel?: string | null;
}

export interface PerceptionAction {
  type: 'quiz' | 'revise_topic' | 'mock_exam' | 'study_session';
  narrative: string;
  impactEstimate: number; // percentage-point impact estimate
  route: string;
}

export interface PerceptionOutput {
  /** Layer 1: DESCRIPTIVE — what is happening */
  descriptive: {
    currentAverage: number;
    accountedWeight: number;
    projectedFinal: number;
    passProbability: number;
    requiredForTarget: number | null;
    targetGrade: number;
  };

  /** Layer 2: INTERPRETIVE — what it means */
  interpretive: {
    trajectory: 'improving' | 'stable' | 'declining' | 'unknown';
    riskLabel: 'safe' | 'borderline' | 'at-risk' | 'critical';
    riskNarrative: string;
    weightBearing: string;
  };

  /** Layer 3: PRESCRIPTIVE — what to do next */
  prescriptive: {
    actions: PerceptionAction[];
    urgency: 'low' | 'medium' | 'high';
  };
}

export class PerceptionEngine {
  static compute(input: PerceptionInput): PerceptionOutput {
    const descriptive = {
      currentAverage: input.currentAverage,
      accountedWeight: input.accountedWeight,
      projectedFinal: input.projectedFinal,
      passProbability: input.passProbability,
      requiredForTarget: input.requiredForTarget,
      targetGrade: input.targetGrade,
    };

    const interpretive = this.buildInterpretive(input);
    const prescriptive = this.buildPrescriptive(input, interpretive);

    return { descriptive, interpretive, prescriptive };
  }

  // ── Layer 2: Interpretive ──────────────────────────────────────────

  private static buildInterpretive(input: PerceptionInput): PerceptionOutput['interpretive'] {
    const trajectory = this.computeTrajectory(input);
    const riskLabel = this.computeRiskLabel(input);
    const riskNarrative = this.buildRiskNarrative(input, trajectory, riskLabel);
    const weightBearing = this.buildWeightBearing(input);

    return { trajectory, riskLabel, riskNarrative, weightBearing };
  }

  private static computeTrajectory(input: PerceptionInput): PerceptionOutput['interpretive']['trajectory'] {
    if (input.previousAverage === null) return 'unknown';
    const delta = input.currentAverage - input.previousAverage;
    if (delta > 2) return 'improving';
    if (delta < -2) return 'declining';
    return 'stable';
  }

  private static computeRiskLabel(input: PerceptionInput): PerceptionOutput['interpretive']['riskLabel'] {
    // Impossible target
    if (input.requiredForTarget !== null && input.requiredForTarget > 100) return 'critical';
    // Failing projection
    if (input.projectedFinal < 50) return 'critical';
    // At risk: pass probability below 60% or required score above 85
    if (input.passProbability < 60) return 'at-risk';
    if (input.requiredForTarget !== null && input.requiredForTarget > 85) return 'at-risk';
    // Borderline: pass probability below 80% or required above 75
    if (input.passProbability < 80) return 'borderline';
    if (input.requiredForTarget !== null && input.requiredForTarget > 75) return 'borderline';
    return 'safe';
  }

  private static buildRiskNarrative(
    input: PerceptionInput,
    trajectory: PerceptionOutput['interpretive']['trajectory'],
    riskLabel: PerceptionOutput['interpretive']['riskLabel']
  ): string {
    const avgStr = input.currentAverage.toFixed(1);
    const projStr = input.projectedFinal.toFixed(1);
    const passStr = input.passProbability.toFixed(0);

    const isHS = input.educationLevel === 'high_school';
    const teacherWord = isHS ? 'teacher' : 'lecturer';
    const workWord = isHS ? 'schoolwork' : 'coursework';
    const gradeWord = isHS ? 'year mark' : 'final grade';

    switch (riskLabel) {
      case 'critical':
        if (input.requiredForTarget !== null && input.requiredForTarget > 100) {
          return `Your current average is ${avgStr}% and achieving your target now requires more than 100% on remaining work. Consider speaking with your ${teacherWord} about options.`;
        }
        return `At ${avgStr}%, your projected ${gradeWord} of ${projStr}% puts you at serious risk. Only ${passStr}% chance of passing at this rate.`;

      case 'at-risk': {
        const reqStr = input.requiredForTarget?.toFixed(1) ?? 'N/A';
        const trajectoryNote = trajectory === 'declining'
          ? ' Your grade is also trending downward.'
          : trajectory === 'improving'
          ? ' The good news: your grade is trending upward.'
          : '';
        return `You need ${reqStr}% on remaining work to reach your target. ${trajectoryNote} With ${input.remainingWeight.toFixed(0)}% of ${workWord} still ahead, there is room to move — but action is needed now.`;
      }

      case 'borderline': {
        const reqStr = input.requiredForTarget?.toFixed(1) ?? 'N/A';
        return `You are on a borderline trajectory at ${avgStr}%. You need ${reqStr}% on remaining assessments to reach your target. Consistent study effort will stabilise this.`;
      }

      case 'safe': {
        const trajectoryNote = trajectory === 'improving'
          ? ' Your trajectory is improving — keep the momentum.'
          : trajectory === 'declining'
          ? ' However, your trajectory is declining. Stay focused.'
          : '';
        return `Strong position at ${avgStr}% with a projected final of ${projStr}%.${trajectoryNote}`;
      }

      default:
        return `Your current average is ${avgStr}%.`;
    }
  }

  private static buildWeightBearing(input: PerceptionInput): string {
    if (input.remainingAssessments.length === 0) {
      return 'All assessments have been graded. Your final grade is determined.';
    }

    // Find the heaviest remaining assessment
    const heaviest = input.remainingAssessments.reduce((max, a) => a.weight > max.weight ? a : max, input.remainingAssessments[0]);

    if (input.remainingWeight > 50) {
      return `${input.remainingWeight.toFixed(0)}% of your grade is still ungraded. ${heaviest.name} alone carries ${heaviest.weight}% — this is your highest-leverage assessment.`;
    }
    if (input.remainingWeight > 20) {
      return `${input.remainingWeight.toFixed(0)}% of your grade remains. ${heaviest.name} (${heaviest.weight}%) is the biggest opportunity to move your grade.`;
    }
    return `Only ${input.remainingWeight.toFixed(0)}% of your grade remains. Every mark counts.`;
  }

  // ── Layer 3: Prescriptive ──────────────────────────────────────────

  private static buildPrescriptive(
    input: PerceptionInput,
    interpretive: PerceptionOutput['interpretive']
  ): PerceptionOutput['prescriptive'] {
    const actions: PerceptionAction[] = [];
    const isHS = input.educationLevel === 'high_school';

    switch (interpretive.riskLabel) {
      case 'critical':
        actions.push({
          type: 'mock_exam',
          narrative: 'Take a timed mock exam to identify your weakest areas immediately.',
          impactEstimate: 8,
          route: '/mock-tests',
        });
        actions.push({
          type: 'study_session',
          narrative: 'Start a focused revision session on your lowest-scoring assessment topic.',
          impactEstimate: 5,
          route: '/study',
        });
        break;

      case 'at-risk':
        actions.push({
          type: 'quiz',
          narrative: `Complete a quiz on your weakest topic to target the ${input.requiredForTarget?.toFixed(0) ?? ''}% you need on remaining work.`,
          impactEstimate: 4,
          route: '/quiz',
        });
        actions.push({
          type: 'revise_topic',
          narrative: 'Revise the topic where you lost the most marks to recover quickly.',
          impactEstimate: 3,
          route: '/study',
        });
        break;

      case 'borderline':
        actions.push({
          type: 'quiz',
          narrative: 'Complete 2 quizzes to stabilise your grade trajectory and build confidence.',
          impactEstimate: 3,
          route: '/quiz',
        });
        actions.push({
          type: 'study_session',
          narrative: 'A 25-minute focused study session can shift your projection by 2-3%.',
          impactEstimate: 2,
          route: '/study',
        });
        break;

      case 'safe':
        actions.push({
          type: 'quiz',
          narrative: 'You are in a strong position. Keep it sharp with a quick quiz.',
          impactEstimate: 1,
          route: '/quiz',
        });
        if (interpretive.trajectory === 'declining') {
          actions.push({
            type: 'revise_topic',
            narrative: 'Your trajectory is slipping. A targeted revision will lock in your position.',
            impactEstimate: 2,
            route: '/study',
          });
        }
        break;
    }

    // For high school: add APS-focused action if at-risk or borderline
    if (isHS && (interpretive.riskLabel === 'at-risk' || interpretive.riskLabel === 'borderline')) {
      actions.push({
        type: 'study_session',
        narrative: 'Improve your weakest subject by 5% to gain 1 APS point toward your university target.',
        impactEstimate: 3,
        route: '/study',
      });
    }

    // Always add a high-weight assessment action if significant weight remains
    if (input.remainingWeight >= 20 && input.remainingAssessments.length > 0) {
      const heaviest = input.remainingAssessments.reduce((max, a) => a.weight > max.weight ? a : max, input.remainingAssessments[0]);
      actions.push({
        type: 'study_session',
        narrative: `Prepare for ${heaviest.name} (${heaviest.weight}% of your grade). This is your highest-leverage remaining assessment.`,
        impactEstimate: Math.round(heaviest.weight * 0.15),
        route: '/study',
      });
    }

    const urgency: PerceptionOutput['prescriptive']['urgency'] =
      interpretive.riskLabel === 'critical' ? 'high' :
      interpretive.riskLabel === 'at-risk' ? 'high' :
      interpretive.riskLabel === 'borderline' ? 'medium' : 'low';

    return { actions, urgency };
  }
}
