/**
 * Flashcard template system for structured card types
 * Allows creating cards with predefined question/answer formats
 */

export type CardTemplate = 'blank' | 'vocabulary' | 'definition' | 'formula' | 'comparison' | 'timeline' | 'qa';

export interface CardTemplateConfig {
  id: CardTemplate;
  name: string;
  description: string;
  frontLabel: string;
  backLabel: string;
  frontPlaceholder: string;
  backPlaceholder: string;
  icon: string;
}

export const CARD_TEMPLATES: Record<CardTemplate, CardTemplateConfig> = {
  blank: {
    id: 'blank',
    name: 'Blank Card',
    description: 'Create any type of flashcard',
    frontLabel: 'Front',
    backLabel: 'Back',
    frontPlaceholder: 'Question or prompt...',
    backPlaceholder: 'Answer or explanation...',
    icon: '📝'
  },
  vocabulary: {
    id: 'vocabulary',
    name: 'Vocabulary',
    description: 'Learn new words and terms',
    frontLabel: 'Word',
    backLabel: 'Definition & Example',
    frontPlaceholder: 'e.g., Photosynthesis',
    backPlaceholder: 'The process by which plants convert sunlight into chemical energy...',
    icon: '📚'
  },
  definition: {
    id: 'definition',
    name: 'Definition',
    description: 'Define terms and concepts',
    frontLabel: 'Term or Concept',
    backLabel: 'Definition',
    frontPlaceholder: 'What is mitosis?',
    backPlaceholder: 'A type of cell division...',
    icon: '💡'
  },
  formula: {
    id: 'formula',
    name: 'Formula',
    description: 'Learn equations and formulas',
    frontLabel: 'Formula Name',
    backLabel: 'Formula & Explanation',
    frontPlaceholder: 'e.g., Pythagorean Theorem',
    backPlaceholder: 'a² + b² = c²\nUsed to find the length of sides in a right triangle...',
    icon: '🧮'
  },
  comparison: {
    id: 'comparison',
    name: 'Comparison',
    description: 'Compare and contrast concepts',
    frontLabel: 'What are the differences between...?',
    backLabel: 'Comparison & Contrast',
    frontPlaceholder: 'e.g., Mitosis vs. Meiosis',
    backPlaceholder: 'Mitosis: produces 2 identical cells, for growth and repair\nMeiosis: produces 4 unique cells, for reproduction...',
    icon: '⚖️'
  },
  timeline: {
    id: 'timeline',
    name: 'Timeline',
    description: 'Remember dates and sequences',
    frontLabel: 'Event or Year',
    backLabel: 'Context & Details',
    frontPlaceholder: 'e.g., 1492',
    backPlaceholder: 'Columbus sailed the ocean blue. Discovery of the Americas by Europeans...',
    icon: '📅'
  },
  qa: {
    id: 'qa',
    name: 'Question & Answer',
    description: 'Traditional Q&A format',
    frontLabel: 'Question',
    backLabel: 'Answer',
    frontPlaceholder: 'Ask a specific question...',
    backPlaceholder: 'Provide a detailed answer...',
    icon: '❓'
  }
};

/**
 * Get template configuration by ID
 */
export function getTemplate(templateId: CardTemplate): CardTemplateConfig {
  return CARD_TEMPLATES[templateId] || CARD_TEMPLATES.blank;
}

/**
 * Get all available templates
 */
export function getAllTemplates(): CardTemplateConfig[] {
  return Object.values(CARD_TEMPLATES);
}

/**
 * Format a card using a template
 * Returns formatted front and back text
 */
export function formatCardWithTemplate(
  template: CardTemplate,
  front: string,
  back: string
): { front: string; back: string } {
  // For most templates, we just pass through the values
  // But we could add automatic formatting here if needed
  return { front: front.trim(), back: back.trim() };
}
