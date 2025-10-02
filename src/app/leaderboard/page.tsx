import Link from 'next/link';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Sparkles, Trophy } from 'lucide-react';
import { leaderboardData } from '@/lib/data';

export default function LeaderboardPage() {
  return (
    <div className="min-h-screen bg-background">
       <header className="container mx-auto flex h-20 items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2">
          <Sparkles className="h-7 w-7 text-primary" />
          <span className="font-headline text-2xl font-bold text-foreground">
            StudyVerse
          </span>
        </Link>
        <Button asChild>
          <Link href="/dashboard">Back to App</Link>
        </Button>
      </header>
      
      <main className="container mx-auto px-4 py-8 md:px-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              <Trophy className="h-8 w-8 text-accent" />
              <span className="font-headline text-3xl">Top Learners</span>
            </CardTitle>
            <CardDescription>
              See who's leading the pack. Leaderboards are updated hourly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Rank</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead className="text-right">Level</TableHead>
                  <TableHead className="text-right">Total XP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {leaderboardData.map((user, index) => (
                  <TableRow key={index} className={user.name === 'Alex' ? 'bg-primary/10' : ''}>
                    <TableCell className="font-bold text-lg">{user.rank}</TableCell>
                    <TableCell className="font-medium">{user.name}</TableCell>
                    <TableCell className="text-right font-medium">{user.level}</TableCell>
                    <TableCell className="text-right font-medium">
                      {user.xp.toLocaleString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
