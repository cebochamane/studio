import Link from 'next/link';
import Image from 'next/image';
import {
  Book,
  BrainCircuit,
  CalendarCheck,
  ChevronRight,
  Award,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { UhamboLogo } from '@/components/uhambo-logo';

const features = [
  {
    icon: <Award className="h-8 w-8 text-primary" />,
    title: 'Gamified Learning',
    description: 'Earn XP, level up, and collect badges. Turn studying into a rewarding adventure.',
  },
  {
    icon: <Book className="h-8 w-8 text-primary" />,
    title: 'Flashcard Mastery',
    description: 'Optimize learning with spaced repetition. Remember more, in less time.',
  },
  {
    icon: <BrainCircuit className="h-8 w-8 text-primary" />,
    title: 'AI-Powered Tools',
    description: 'Convert notes to audio with text-to-speech and get smart summaries.',
  },
  {
    icon: <CalendarCheck className="h-8 w-8 text-primary" />,
    title: 'Intelligent Planner',
    description: 'Manage tasks, notes, and deadlines in one integrated dashboard.',
  },
];

export default function Home() {
  const heroImage = PlaceHolderImages.find((img) => img.id === 'hero-1');

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="container mx-auto flex h-20 items-center justify-between px-4 md:px-6">
        <Link href="/" className="flex items-center gap-2">
          <UhamboLogo className="h-8 w-auto text-foreground" />
          <span className="font-headline text-2xl font-bold text-foreground">
            Uhambo
          </span>
        </Link>
        <nav className="flex items-center gap-4">
          <Button variant="ghost" asChild>
            <Link href="/leaderboard">Leaderboard</Link>
          </Button>
          <Button asChild>
            <Link href="/dashboard">
              Launch App <ChevronRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </nav>
      </header>

      <main className="flex-1">
        <section className="container mx-auto px-4 py-20 text-center md:px-6 md:py-32">
          <div className="mx-auto max-w-3xl">
            <h1 className="font-headline text-4xl font-bold tracking-tighter text-foreground sm:text-5xl md:text-6xl lg:text-7xl">
              Unlock Your Learning Potential
            </h1>
            <p className="mt-6 text-lg text-muted-foreground md:text-xl">
              Uhambo is the all-in-one platform to organize your studies,
              master subjects with AI-powered tools, and make learning fun.
            </p>
            <Button size="lg" className="mt-8" asChild>
              <Link href="/dashboard">Get Started for Free</Link>
            </Button>
          </div>
        </section>

        <section className="bg-muted/30 py-20 md:py-32">
          <div className="container mx-auto px-4 md:px-6">
            <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">
              {features.map((feature) => (
                <div key={feature.title} className="flex flex-col items-center text-center">
                  {feature.icon}
                  <h3 className="mt-4 font-headline text-xl font-semibold">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-muted-foreground">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="container mx-auto grid items-center gap-12 px-4 py-20 md:grid-cols-2 md:px-6 md:py-32">
          {heroImage && (
             <Image
              src={heroImage.imageUrl}
              alt={heroImage.description}
              width={600}
              height={400}
              className="rounded-xl shadow-2xl"
              data-ai-hint={heroImage.imageHint}
            />
          )}
          <div>
            <h2 className="font-headline text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              A smarter way to study.
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              From intelligent scheduling to AI-driven flashcards, Uhambo provides the tools you need to succeed academically and stay motivated. Stop juggling apps and start learning effectively.
            </p>
            <Button size="lg" className="mt-6" asChild>
              <Link href="/dashboard">Explore Dashboard</Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="bg-muted/30 py-8">
        <div className="container mx-auto flex flex-col items-center justify-between px-4 md:flex-row md:px-6">
          <div className="flex items-center gap-2">
            <UhamboLogo className="h-7 w-auto text-foreground" />
            <span className="font-headline text-xl font-bold text-foreground">
              Uhambo
            </span>
          </div>
          <p className="mt-4 text-sm text-muted-foreground md:mt-0">
            © {new Date().getFullYear()} Uhambo. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
