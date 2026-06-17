import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function Contact() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-6 py-14">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-foreground" style={{ fontSize: '28px', fontWeight: 600 }}>
            Contact
          </h1>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/">Back</Link>
          </Button>
        </div>

        <p className="mt-2 text-sm text-muted-foreground">We usually reply within 1–2 business days.</p>

        <div className="mt-10 space-y-6 text-sm text-muted-foreground" style={{ lineHeight: 1.75 }}>
          <div className="rounded-2xl border border-border bg-secondary p-6">
            <p className="text-foreground" style={{ fontWeight: 600 }}>Email support</p>
            <p className="mt-1">
              <a
                className="text-foreground underline underline-offset-4 hover:opacity-80"
                href="mailto:support@uhambo.app"
              >
                support@uhambo.app
              </a>
            </p>
            <p className="mt-3">
              Include your browser/device and what you were doing when the issue happened.
            </p>
          </div>

          <p>
            If you’d rather not email, you can also return to the app and continue studying.
          </p>

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild className="rounded-full" size="lg">
              <Link to="/signup">Get started</Link>
            </Button>
            <Button asChild variant="secondary" className="rounded-full" size="lg">
              <Link to="/login">Log in</Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
