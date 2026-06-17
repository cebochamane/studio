// Content Recommender — bridges GradeGuide intelligence with AI content generation
// Identifies weak topics and recommends prioritized content actions.

import { queryDb, queryOneDb } from '@shared/db';
import { GradeCalculationEngine } from './gradeCalculationEngine';

interface Recommendation {
  type: 'flashcard' | 'quiz' | 'mock_exam' | 'podcast';
  topic: string;
  narrative: string;
  priority: number; // 1 = highest
}

interface RecommendationResult {
  courseId: string;
  courseName: string;
  currentAverage: number;
  projectedFinal: number;
  passProbability: number;
  weakTopics: string[];
  recommendations: Recommendation[];
}

export class ContentRecommender {
  /**
   * Get content recommendations for a course based on grade performance.
   * Prioritizes weak assessment areas for targeted content generation.
   */
  static async getRecommendations(
    userId: string,
    courseId: string,
    educationLevel?: string | null
  ): Promise<RecommendationResult> {
    const isHS = educationLevel === 'high_school';
    const subjectWord = isHS ? 'subject' : 'course';
    const fullLabel = isHS ? 'Full subject' : 'Full course';

    // Get course
    const course = await queryOneDb<any>(
      'SELECT * FROM Courses WHERE id = @courseId AND userId = @userId',
      { courseId, userId }
    );

    if (!course) {
      throw new Error('Course not found');
    }

    // Get assessments and marks
    const assessments = await queryDb<any>(
      'SELECT * FROM CourseAssessments WHERE courseId = @courseId',
      { courseId }
    );

    const marks = await queryDb<any>(
      'SELECT * FROM AssessmentMarks WHERE courseId = @courseId AND userId = @userId',
      { courseId, userId }
    );

    // Calculate grades
    const gradeResult = GradeCalculationEngine.calculateCourseGrades(course, assessments, marks);

    // Identify weak areas — assessments with lowest marksPercentage
    const gradedAssessments = assessments
      .map((a: any) => {
        const mark = marks.find((m: any) => m.assessmentId === a.id);
        return {
          name: a.name,
          type: a.assessmentType,
          weight: a.weight,
          marksPercentage: mark?.marksPercentage,
        };
      })
      .filter((a: any) => a.marksPercentage !== undefined)
      .sort((a: any, b: any) => (a.marksPercentage || 0) - (b.marksPercentage || 0));

    // Extract weak topics (lowest-scoring assessments)
    const weakTopics = gradedAssessments
      .filter((a: any) => a.marksPercentage < 70)
      .slice(0, 5)
      .map((a: any) => a.name);

    // Build recommendations
    const recommendations: Recommendation[] = [];
    let priority = 1;

    // If there are weak areas, prioritize targeted content
    if (weakTopics.length > 0) {
      const weakestTopic = weakTopics[0];

      recommendations.push({
        type: 'flashcard',
        topic: weakestTopic,
        narrative: `Generate flashcards focused on "${weakestTopic}" — your lowest-scoring ${subjectWord} area.`,
        priority: priority++,
      });

      recommendations.push({
        type: 'quiz',
        topic: weakestTopic,
        narrative: `Take a quiz on "${weakestTopic}" to test your understanding.`,
        priority: priority++,
      });

      if (weakTopics.length >= 2) {
        recommendations.push({
          type: 'podcast',
          topic: weakTopics.slice(0, 3).join(', '),
          narrative: `Listen to a revision podcast covering: ${weakTopics.slice(0, 3).join(', ')}.`,
          priority: priority++,
        });
      }
    }

    // Always recommend a mock exam if significant weight remains
    const remainingWeight = gradeResult.remainingWeight;
    if (remainingWeight >= 20) {
      recommendations.push({
        type: 'mock_exam',
        topic: fullLabel,
        narrative: `Take a mock exam — ${remainingWeight.toFixed(0)}% of your ${subjectWord} grade is still ahead.`,
        priority: priority++,
      });
    }

    // General recommendations if no weak areas found
    if (recommendations.length === 0) {
      recommendations.push({
        type: 'quiz',
        topic: 'General revision',
        narrative: 'Your grades are strong. Keep sharp with a general quiz.',
        priority: priority++,
      });
      recommendations.push({
        type: 'podcast',
        topic: 'Weekly recap',
        narrative: 'Listen to a weekly study podcast to reinforce your knowledge.',
        priority: priority++,
      });
    }

    return {
      courseId,
      courseName: course.name,
      currentAverage: gradeResult.currentAverage,
      projectedFinal: gradeResult.projectedFinalGrade,
      passProbability: gradeResult.passLikelihood,
      weakTopics,
      recommendations,
    };
  }
}
