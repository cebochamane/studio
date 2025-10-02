import { BookOpen } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function FlashcardsPage() {
  return (
    <div>
      <h1 className="font-headline text-3xl font-bold tracking-tight">
        Flashcard Mastery
      </h1>
      <p className="mt-2 text-muted-foreground">
        Create decks, add cards, and master subjects with spaced repetition.
      </p>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-6 w-6 text-primary" />
            Coming Soon!
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            The full Flashcard Mastery module is being developed. Soon you'll be able to create and review your flashcard decks right here.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
