'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  ChevronLeft, 
  ChevronRight, 
  RotateCcw, 
  Check, 
  X, 
  Star,
  BookOpen,
  Trophy
} from 'lucide-react';

interface Flashcard {
  id: string;
  question: string;
  answer: string;
  subject: string;
  grade: number;
  difficulty: 'easy' | 'medium' | 'hard';
  lastReviewed?: Date;
  reviewCount: number;
  correctCount: number;
  nextReview: Date;
}

interface FlashcardStats {
  total: number;
  reviewed: number;
  correct: number;
  streak: number;
  accuracy: number;
}

const SUBJECTS = [
  'Mathematics',
  'Physical Sciences',
  'Life Sciences',
  'Accounting',
  'Information Technology',
];

const GRADES = [10, 11, 12];

const DIFFICULTY_COLORS = {
  easy: 'bg-green-100 text-green-800',
  medium: 'bg-yellow-100 text-yellow-800',
  hard: 'bg-red-100 text-red-800',
};

export function FlashcardSystem() {
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedGrade, setSelectedGrade] = useState<number | null>(null);
  const [stats, setStats] = useState<FlashcardStats>({
    total: 0,
    reviewed: 0,
    correct: 0,
    streak: 0,
    accuracy: 0,
  });

  // Sample flashcards - in production, these would come from your database
  useEffect(() => {
    const sampleCards: Flashcard[] = [
      {
        id: '1',
        question: 'What is the quadratic formula?',
        answer: 'x = (-b ± √(b² - 4ac)) / (2a)',
        subject: 'Mathematics',
        grade: 10,
        difficulty: 'medium',
        reviewCount: 0,
        correctCount: 0,
        nextReview: new Date(),
      },
      {
        id: '2',
        question: 'What is Newton\'s First Law of Motion?',
        answer: 'An object at rest stays at rest and an object in motion stays in motion with the same speed and in the same direction unless acted upon by an unbalanced force.',
        subject: 'Physical Sciences',
        grade: 11,
        difficulty: 'easy',
        reviewCount: 0,
        correctCount: 0,
        nextReview: new Date(),
      },
      {
        id: '3',
        question: 'What is photosynthesis?',
        answer: 'The process by which green plants and some other organisms use sunlight to synthesize foods from carbon dioxide and water.',
        subject: 'Life Sciences',
        grade: 10,
        difficulty: 'easy',
        reviewCount: 0,
        correctCount: 0,
        nextReview: new Date(),
      },
      {
        id: '4',
        question: 'What is the accounting equation?',
        answer: 'Assets = Liabilities + Equity',
        subject: 'Accounting',
        grade: 10,
        difficulty: 'easy',
        reviewCount: 0,
        correctCount: 0,
        nextReview: new Date(),
      },
      {
        id: '5',
        question: 'What is the difference between a function and a procedure in programming?',
        answer: 'A function returns a value, while a procedure performs an action without returning a value.',
        subject: 'Information Technology',
        grade: 12,
        difficulty: 'medium',
        reviewCount: 0,
        correctCount: 0,
        nextReview: new Date(),
      },
    ];
    setFlashcards(sampleCards);
    setStats({
      total: sampleCards.length,
      reviewed: 0,
      correct: 0,
      streak: 0,
      accuracy: 0,
    });
  }, []);

  const filteredCards = flashcards.filter(card => {
    if (selectedSubject !== 'all' && card.subject !== selectedSubject) return false;
    if (selectedGrade && card.grade !== selectedGrade) return false;
    return true;
  });

  const currentCard = filteredCards[currentCardIndex];

  const handleNext = () => {
    if (currentCardIndex < filteredCards.length - 1) {
      setCurrentCardIndex(currentCardIndex + 1);
      setShowAnswer(false);
    }
  };

  const handlePrevious = () => {
    if (currentCardIndex > 0) {
      setCurrentCardIndex(currentCardIndex - 1);
      setShowAnswer(false);
    }
  };

  const handleAnswer = (correct: boolean) => {
    if (!currentCard) return;

    const updatedCards = flashcards.map(card => {
      if (card.id === currentCard.id) {
        return {
          ...card,
          reviewCount: card.reviewCount + 1,
          correctCount: card.correctCount + (correct ? 1 : 0),
          lastReviewed: new Date(),
          nextReview: calculateNextReview(correct, card.reviewCount),
        };
      }
      return card;
    });

    setFlashcards(updatedCards);

    // Update stats
    const newStats = {
      total: stats.total,
      reviewed: stats.reviewed + 1,
      correct: stats.correct + (correct ? 1 : 0),
      streak: correct ? stats.streak + 1 : 0,
      accuracy: ((stats.correct + (correct ? 1 : 0)) / (stats.reviewed + 1)) * 100,
    };
    setStats(newStats);

    // Move to next card
    handleNext();
  };

  const calculateNextReview = (correct: boolean, reviewCount: number): Date => {
    // Spaced repetition algorithm
    const intervals = [1, 3, 7, 14, 30]; // days
    const interval = intervals[Math.min(reviewCount, intervals.length - 1)];
    const multiplier = correct ? 1 : 0.5;
    
    const nextReview = new Date();
    nextReview.setDate(nextReview.getDate() + Math.floor(interval * multiplier));
    return nextReview;
  };

  const resetProgress = () => {
    setCurrentCardIndex(0);
    setShowAnswer(false);
    setStats({
      total: flashcards.length,
      reviewed: 0,
      correct: 0,
      streak: 0,
      accuracy: 0,
    });
  };

  if (filteredCards.length === 0) {
    return (
      <Card className="h-full flex items-center justify-center">
        <CardContent className="text-center">
          <BookOpen className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
          <h3 className="text-lg font-semibold mb-2">No flashcards found</h3>
          <p className="text-muted-foreground">
            Try adjusting your filters or add some flashcards to get started.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="h-full flex flex-col space-y-4">
      {/* Filters and Stats */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex gap-2 flex-1">
          <Select value={selectedSubject} onValueChange={setSelectedSubject}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Subjects</SelectItem>
              {SUBJECTS.map(subject => (
                <SelectItem key={subject} value={subject}>
                  {subject}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          <Select 
            value={selectedGrade?.toString() || ''} 
            onValueChange={(value) => setSelectedGrade(value ? parseInt(value) : null)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select grade" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="">All Grades</SelectItem>
              {GRADES.map(grade => (
                <SelectItem key={grade} value={grade.toString()}>
                  Grade {grade}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        
        <Button variant="outline" onClick={resetProgress}>
          <RotateCcw className="h-4 w-4 mr-2" />
          Reset
        </Button>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-500" />
              <div>
                <p className="text-sm text-muted-foreground">Total</p>
                <p className="text-lg font-semibold">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              <div>
                <p className="text-sm text-muted-foreground">Correct</p>
                <p className="text-lg font-semibold">{stats.correct}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Trophy className="h-4 w-4 text-yellow-500" />
              <div>
                <p className="text-sm text-muted-foreground">Streak</p>
                <p className="text-lg font-semibold">{stats.streak}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-2">
              <Star className="h-4 w-4 text-purple-500" />
              <div>
                <p className="text-sm text-muted-foreground">Accuracy</p>
                <p className="text-lg font-semibold">{stats.accuracy.toFixed(0)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Progress Bar */}
      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span>Progress</span>
          <span>{stats.reviewed} / {stats.total}</span>
        </div>
        <Progress value={(stats.reviewed / stats.total) * 100} />
      </div>

      {/* Flashcard */}
      <Card className="flex-1">
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-lg">
              Card {currentCardIndex + 1} of {filteredCards.length}
            </CardTitle>
            <div className="flex gap-2">
              <Badge variant="outline">{currentCard.subject}</Badge>
              <Badge variant="secondary">Grade {currentCard.grade}</Badge>
              <Badge className={DIFFICULTY_COLORS[currentCard.difficulty]}>
                {currentCard.difficulty}
              </Badge>
            </div>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col h-full">
          <div className="flex-1 flex items-center justify-center p-8">
            <div className="text-center space-y-4">
              <h3 className="text-xl font-semibold">
                {showAnswer ? 'Answer:' : 'Question:'}
              </h3>
              <p className="text-lg">
                {showAnswer ? currentCard.answer : currentCard.question}
              </p>
            </div>
          </div>
          
          <div className="space-y-4">
            {!showAnswer ? (
              <Button 
                onClick={() => setShowAnswer(true)} 
                className="w-full"
                size="lg"
              >
                Show Answer
              </Button>
            ) : (
              <div className="grid grid-cols-2 gap-4">
                <Button 
                  onClick={() => handleAnswer(false)} 
                  variant="destructive"
                  size="lg"
                >
                  <X className="h-4 w-4 mr-2" />
                  Incorrect
                </Button>
                <Button 
                  onClick={() => handleAnswer(true)} 
                  variant="default"
                  size="lg"
                >
                  <Check className="h-4 w-4 mr-2" />
                  Correct
                </Button>
              </div>
            )}
            
            <div className="flex justify-between">
              <Button 
                variant="outline" 
                onClick={handlePrevious}
                disabled={currentCardIndex === 0}
              >
                <ChevronLeft className="h-4 w-4 mr-2" />
                Previous
              </Button>
              <Button 
                variant="outline" 
                onClick={handleNext}
                disabled={currentCardIndex === filteredCards.length - 1}
              >
                Next
                <ChevronRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
