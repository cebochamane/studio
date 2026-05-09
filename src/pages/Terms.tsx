import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function Terms() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-6 py-14">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-foreground" style={{ fontSize: '28px', fontWeight: 600 }}>
            Terms of Use
          </h1>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/">Back</Link>
          </Button>
        </div>

        <p className="mt-2 text-sm text-muted-foreground">Last updated: May 5, 2026</p>

        <div className="mt-10 space-y-6 text-sm text-muted-foreground" style={{ lineHeight: 1.75 }}>
          <p>
            This is a simple launch placeholder for Uhambo’s terms. Replace with your final terms when ready.
          </p>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>Use of the service</h2>
            <p>
              Don’t misuse the app, attempt to break it, or interfere with other users.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>No guarantees</h2>
            <p>
              We work to keep Uhambo reliable, but the service is provided “as is” and may change over time.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>Contact</h2>
            <p>
              For help or questions, use the contact page.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
