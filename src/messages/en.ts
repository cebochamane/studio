const messages = {
  common: {
    loading: 'Loading...',
    error: 'Error',
    retry: 'Retry',
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    close: 'Close',
    search: 'Search',
    back: 'Back',
    next: 'Next',
    previous: 'Previous',
    submit: 'Submit',
    yes: 'Yes',
    no: 'No'
  },
  navigation: {
    home: 'Home',
    dashboard: 'Dashboard',
    notes: 'Notes',
    flashcards: 'Flashcards',
    podcast: 'Podcast',
    pomodoro: 'Pomodoro',
    leaderboard: 'Leaderboard',
    profile: 'Profile',
    schedule: 'Schedule',
    settings: 'Settings'
  },
  landing: {
    hero: {
      title: 'Unlock Your Learning Potential',
      subtitle:
        'Uhambo is the all-in-one platform to organize your studies, master subjects with AI-powered tools, and make learning fun.',
      cta: 'Get Started for Free',
      launch: 'Launch App'
    },
    features: {
      title: 'Features',
      gamified: {
        title: 'Gamified Learning',
        description:
          'Earn XP, level up, and collect badges. Turn studying into a rewarding adventure.'
      },
      flashcards: {
        title: 'Flashcard Mastery',
        description:
          'Optimize learning with spaced repetition. Remember more, in less time.'
      },
      ai: {
        title: 'AI-Powered Tools',
        description: 'Convert notes to audio with text-to-speech and get smart summaries.'
      },
      planner: {
        title: 'Intelligent Planner',
        description: 'Manage tasks, notes, and deadlines in one integrated dashboard.'
      }
    }
  },
  language: {
    select: 'Select Language',
    english: 'English',
    zulu: 'isiZulu',
    xhosa: 'isiXhosa'
  }
} as const;

export default messages;
