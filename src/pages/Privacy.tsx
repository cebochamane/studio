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

        <p className="mt-2 text-sm text-muted-foreground">Last updated: 5 July 2026</p>

        <div className="mt-10 space-y-8 text-sm text-muted-foreground" style={{ lineHeight: 1.8 }}>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>1. Who we are</h2>
            <p>
              Uhambo is a student productivity platform designed to help South African university students
              study smarter. We are operated by Uhambo and can be reached at{' '}
              <a href="mailto:cebosbongachamane@gmail.com" className="underline underline-offset-2 hover:text-foreground transition-colors">
                cebosbongachamane@gmail.com
              </a>.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>2. Information we collect</h2>
            <p>When you create an account or use Uhambo, we may collect:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Your name and email address (from sign-up or Google Sign-In)</li>
              <li>Your university affiliation (if you choose to provide it)</li>
              <li>Study content you create: notes, flashcards, course outlines, and quiz responses</li>
              <li>Usage data such as features used and session timestamps</li>
            </ul>
            <p className="mt-2">
              We do not collect payment information, government IDs, or any sensitive personal data.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>3. How we use your information</h2>
            <p>We use your information to:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Provide and personalise the Uhambo service</li>
              <li>Save your study materials and progress across devices</li>
              <li>Generate AI-powered study tools (flashcards, summaries, podcasts) from content you upload</li>
              <li>Send transactional emails such as email verification and password reset links</li>
              <li>Improve the platform based on aggregated, anonymised usage patterns</li>
            </ul>
            <p className="mt-2">
              We do not sell your personal information to third parties.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>4. Google Sign-In</h2>
            <p>
              If you sign in with Google, we receive your name, email address, and profile picture from Google.
              We use this solely to create and manage your Uhambo account. We do not access your Google Drive,
              Gmail, Calendar, or any other Google data.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>5. Data storage and security</h2>
            <p>
              Your data is stored securely on Microsoft Azure infrastructure in the South Africa North region.
              We use industry-standard encryption in transit (HTTPS/TLS) and at rest. Access to your data is
              restricted to authenticated sessions only.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>6. Community course outlines</h2>
            <p>
              If you choose to share a course outline with the Uhambo community library, that outline
              (including the course name, university, course code, and assessment structure) will be visible
              to other students on the platform. No personal information is attached to shared outlines.
              You can opt out of sharing at the time of upload.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>7. Your rights</h2>
            <p>You have the right to:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Access the personal data we hold about you</li>
              <li>Request correction of inaccurate data</li>
              <li>Request deletion of your account and associated data</li>
            </ul>
            <p className="mt-2">
              To exercise any of these rights, email us at{' '}
              <a href="mailto:cebosbongachamane@gmail.com" className="underline underline-offset-2 hover:text-foreground transition-colors">
                cebosbongachamane@gmail.com
              </a>.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>8. Cookies</h2>
            <p>
              Uhambo uses essential cookies and local storage to keep you signed in and maintain your session.
              We do not use advertising or tracking cookies.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>9. Changes to this policy</h2>
            <p>
              We may update this policy from time to time. When we do, we will update the date at the top of
              this page. Continued use of Uhambo after changes constitutes acceptance of the updated policy.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>10. Contact</h2>
            <p>
              For privacy questions or requests, contact us at{' '}
              <a href="mailto:cebosbongachamane@gmail.com" className="underline underline-offset-2 hover:text-foreground transition-colors">
                cebosbongachamane@gmail.com
              </a>.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
