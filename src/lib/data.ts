import {
  LayoutDashboard,
  Book,
  Calendar,
  FileText,
  Trophy,
  User,
  Clock,
  Podcast,
} from 'lucide-react';

export const user = {
  name: 'Alex',
  avatar: 'user-avatar-1',
  level: 12,
  xp: 450,
  xpToNextLevel: 1000,
  streak: 15,
  country: 'South Africa',
  province: 'Gauteng',
};

export const leaderboardData = [
  { rank: 1, name: 'Sophia', xp: 25800, level: 25, country: 'South Africa', province: 'Western Cape' },
  { rank: 2, name: 'Liam', xp: 24100, level: 24, country: 'South Africa', province: 'KwaZulu-Natal' },
  { rank: 3, name: 'Olivia', xp: 22500, level: 23, country: 'South Africa', province: 'Gauteng' },
  { rank: 4, name: 'Noah', xp: 20300, level: 21, country: 'South Africa', province: 'Western Cape' },
  { rank: 5, name: 'Emma', xp: 19800, level: 20, country: 'South Africa', province: 'Gauteng' },
  { rank: 6, name: 'Alex', xp: 18050, level: 8, country: 'South Africa', province: 'Gauteng' },
  { rank: 7, name: 'Ava', xp: 17600, level: 18, country: 'South Africa', province: 'KwaZulu-Natal' },
  { rank: 8, name: 'Isabella', xp: 16500, level: 17, country: 'South Africa', province: 'Free State' },
  { rank: 9, name: 'Mason', xp: 15200, level: 16, country: 'South Africa', province: 'Limpopo' },
  { rank: 10, name: 'Ethan', xp: 14800, level: 15, country: 'South Africa', province: 'Eastern Cape' },
];

export const tasks = [
  { id: '1', title: 'Review Chapter 5 of Biology', completed: false, dueDate: 'Tomorrow' },
  { id: '2', title: 'Complete Math homework', completed: false, dueDate: 'Tomorrow' },
  { id: '3', title: 'Start History essay draft', completed: true, dueDate: 'Yesterday' },
  { id: '4', title: 'Practice Spanish vocabulary', completed: false, dueDate: 'In 2 days' },
];

export const notes = [
    { id: 'note-1', title: 'Biology Chapter 5 Summary', content: 'Metabolism is the set of life-sustaining chemical reactions in organisms. The three main purposes of metabolism are: the conversion of food to energy to run cellular processes; the conversion of food/fuel to building blocks for proteins, lipids, nucleic acids, and some carbohydrates; and the elimination of metabolic wastes.'},
    { id: 'note-2', title: 'History Essay Ideas', content: 'Topic: The impact of the printing press on the Renaissance.\n- Increased dissemination of knowledge.\n- Challenged the church\'s monopoly on information.\n- Fueled the Protestant Reformation.' },
    { id: 'note-3', title: 'Spanish Vocab List', content: 'La casa - House\nEl libro - Book\nEl sol - Sun\nLa luna - Moon' }
];

export const navLinks = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/pomodoro", label: "Pomodoro", icon: Clock },
    { href: "/flashcards", label: "Flashcards", icon: Book },
    { href: "/podcast", label: "AI Podcast", icon: Podcast },
    { href: "/schedule", label: "Scheduler", icon: Calendar },
    { href: "/notes", label: "Notes & Tasks", icon: FileText },
    { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { href: "/profile", label: "Profile", icon: User },
];

export const flashcardDecks = [
  {
    id: 'deck-1',
    title: 'Biology Chapter 5',
    cards: [
      { id: 'card-1-1', question: 'What is metabolism?', answer: 'The set of life-sustaining chemical reactions in organisms.' },
      { id: 'card-1-2', question: 'What are the three main purposes of metabolism?', answer: '1. Conversion of food to energy. 2. Conversion of food to building blocks. 3. Elimination of metabolic wastes.' },
    ],
  },
  {
    id: 'deck-2',
    title: 'Spanish Vocabulary',
    cards: [
      { id: 'card-2-1', question: 'La casa', answer: 'House' },
      { id: 'card-2-2', question: 'El libro', answer: 'Book' },
      { id: 'card-2-3', question: 'El sol', answer: 'Sun' },
    ],
  },
];
