import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function Privacy() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-6 py-14">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-foreground" style={{ fontSize: '28px', fontWeight: 600 }}>
            Privacy Policy
          </h1>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/">Back</Link>
          </Button>
        </div>

        <p className="mt-2 text-sm text-muted-foreground">Last updated: May 5, 2026</p>

        <div className="mt-10 space-y-6 text-sm text-muted-foreground" style={{ lineHeight: 1.75 }}>
          <p>
            This is a lightweight, launch-ready privacy notice for Uhambo. Replace this text with your final policy
            before marketing heavily or collecting sensitive data.
          </p>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>What we store</h2>
            <p>
              Uhambo stores account data and notes in the cloud. Some learning tools (such as flashcards and mock tests)
              may still be stored locally until syncing is fully enabled.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>Account information</h2>
            <p>
              If you create an account, we store basic account details needed for sign-in and personalization.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>Contact</h2>
            <p>
              Questions? Use the contact page to reach support.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
