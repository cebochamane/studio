// Content Feed Items — reusable helpers for surfacing new AI-generated content
// in the Daily Return Feed. Checks for new flashcards, quizzes, podcasts, mock exams.

import { apiGet } from '@/lib/api';

export interface ContentFeedItem {
  type: 'progress' | 'action';
  icon: string; // lucide icon name
  iconColor: string;
  bgColor: string;
  narrative: string;
  route: string;
  routeLabel: string;
}

/**
 * Check for new AI-generated content since last visit and return feed items.
 */
export async function getContentFeedItems(lastVisitDate: string, educationLevel?: string | null): Promise<ContentFeedItem[]> {
  const items: ContentFeedItem[] = [];
  const isHS = educationLevel === 'high_school';
  const coursesWord = isHS ? 'subjects' : 'courses';

  try {
    // Check for new flashcards (compare count)
    const flashcardsRes = await apiGet<any[]>('flashcards');
    if (flashcardsRes.success && flashcardsRes.data) {
      const newCards = flashcardsRes.data.filter(
        (c: any) => c.createdAt > lastVisitDate && c.cardType
      );
      if (newCards.length > 0) {
        items.push({
          type: 'progress',
          icon: 'BookOpen',
          iconColor: 'text-indigo-600',
          bgColor: 'bg-indigo-50 dark:bg-indigo-950/20',
          narrative: `${newCards.length} new AI flashcard${newCards.length > 1 ? 's' : ''} generated for your ${coursesWord}.`,
          route: '/flashcards',
          routeLabel: 'Review cards',
        });
      }
    }
  } catch {
    // Non-critical
  }

  try {
    // Check for new quizzes
    const quizRes = await apiGet<any[]>('quiz');
    if (quizRes.success && quizRes.data) {
      const newQuizzes = quizRes.data.filter(
        (q: any) => q.createdAt > lastVisitDate
      );
      if (newQuizzes.length > 0) {
        items.push({
          type: 'action',
          icon: 'HelpCircle',
          iconColor: 'text-cyan-600',
          bgColor: 'bg-cyan-50 dark:bg-cyan-950/20',
          narrative: `${newQuizzes.length} new quiz question${newQuizzes.length > 1 ? 's' : ''} ready to test your knowledge.`,
          route: '/quiz',
          routeLabel: 'Take quiz',
        });
      }
    }
  } catch {
    // Non-critical
  }

  try {
    // Check for new podcasts
    const podcastRes = await apiGet<any[]>('podcasts');
    if (podcastRes.success && podcastRes.data) {
      const newPodcasts = podcastRes.data.filter(
        (p: any) => p.createdAt > lastVisitDate && p.courseId
      );
      if (newPodcasts.length > 0) {
        const latest = newPodcasts[0];
        items.push({
          type: 'action',
          icon: 'Podcast',
          iconColor: 'text-violet-600',
          bgColor: 'bg-violet-50 dark:bg-violet-950/20',
          narrative: `New podcast: "${latest.title}" — listen to catch up.`,
          route: '/podcasts',
          routeLabel: 'Listen now',
        });
      }
    }
  } catch {
    // Non-critical
  }

  return items;
}
