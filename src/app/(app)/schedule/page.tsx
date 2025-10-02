import { Calendar } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function SchedulePage() {
  return (
    <div>
      <h1 className="font-headline text-3xl font-bold tracking-tight">
        Intelligent Scheduler
      </h1>
      <p className="mt-2 text-muted-foreground">
        Manage your deadlines, classes, and exams in one place.
      </p>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-6 w-6 text-primary" />
            Coming Soon!
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-muted-foreground">
            The full Intelligent Scheduler is being built. Soon you'll be able to manage your entire academic schedule here.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
