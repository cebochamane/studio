import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { UhamboLogo } from '@/components/uhambo-logo';

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background">
      <div className="text-center space-y-6">
        <div className="flex items-center justify-center gap-2 mb-8">
          <UhamboLogo className="h-12 w-auto text-foreground" />
          <span className="font-headline text-3xl font-bold text-foreground">
            Uhambo
          </span>
        </div>
        
        <h1 className="text-6xl font-bold text-foreground">404</h1>
        <h2 className="text-2xl font-semibold text-muted-foreground">
          Page Not Found
        </h2>
        <p className="text-muted-foreground max-w-md mx-auto">
          The page you're looking for doesn't exist or has been moved.
        </p>
        
        <div className="space-y-4">
          <Button asChild size="lg">
            <Link href="/">
              Go Home
            </Link>
          </Button>
          <div className="text-sm text-muted-foreground">
            Or{' '}
            <Link href="/dashboard" className="text-primary hover:underline">
              visit your dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
