import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';

export default function Terms() {
  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-3xl px-6 py-14">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-foreground" style={{ fontSize: '28px', fontWeight: 600 }}>
            Terms of Service
          </h1>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/">Back</Link>
          </Button>
        </div>

        <p className="mt-2 text-sm text-muted-foreground">Last updated: 5 July 2026</p>

        <div className="mt-10 space-y-8 text-sm text-muted-foreground" style={{ lineHeight: 1.8 }}>

          <p>
            By using Uhambo you agree to these terms. Please read them carefully.
          </p>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>1. The service</h2>
            <p>
              Uhambo is a student productivity platform that provides tools for note-taking, flashcard
              generation, grade tracking, AI-powered study aids, and a community course outline library.
              The service is intended for personal, non-commercial educational use.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>2. Eligibility</h2>
            <p>
              You must be at least 13 years old to use Uhambo. By creating an account you confirm that
              you meet this requirement.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>3. Your account</h2>
            <p>
              You are responsible for maintaining the confidentiality of your account credentials and for
              all activity that occurs under your account. If you suspect unauthorised access, notify us
              immediately at{' '}
              <a href="mailto:cebosbongachamane@gmail.com" className="underline underline-offset-2 hover:text-foreground transition-colors">
                cebosbongachamane@gmail.com
              </a>.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>4. Your content</h2>
            <p>
              You retain ownership of the study materials, notes, and outlines you upload to Uhambo.
              By uploading content you grant us a limited licence to store it, process it with AI tools,
              and (where you opt in) share it with other students through the community library.
              You are responsible for ensuring you have the right to upload any content you submit.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>5. Community library</h2>
            <p>
              Course outlines shared to the community library are visible to other Uhambo users.
              Do not upload content that infringes copyright or contains personal information about
              other people. We reserve the right to remove any content that violates these terms.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>6. Acceptable use</h2>
            <p>You agree not to:</p>
            <ul className="list-disc pl-5 space-y-1 mt-2">
              <li>Use Uhambo for any unlawful purpose</li>
              <li>Attempt to gain unauthorised access to any part of the service or another user's data</li>
              <li>Upload malicious code, spam, or content that infringes third-party rights</li>
              <li>Scrape, reverse engineer, or resell any part of the service</li>
              <li>Use AI-generated study content to misrepresent academic work as your own where prohibited by your institution</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>7. AI-generated content</h2>
            <p>
              Uhambo uses AI to generate flashcards, summaries, podcasts, and other study aids from content
              you provide. AI-generated content may contain errors. You are responsible for verifying accuracy,
              especially for assessments and academic submissions.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>8. Availability</h2>
            <p>
              We aim to keep Uhambo available and reliable, but we do not guarantee uninterrupted access.
              The service is provided "as is" without warranties of any kind. We are not liable for any
              loss of data or study materials arising from service interruptions.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>9. Termination</h2>
            <p>
              You may delete your account at any time from the Settings page. We may suspend or terminate
              accounts that violate these terms. Upon termination, your data will be deleted in accordance
              with our{' '}
              <Link to="/privacy" className="underline underline-offset-2 hover:text-foreground transition-colors">
                Privacy Policy
              </Link>.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>10. Changes</h2>
            <p>
              We may update these terms from time to time. We will notify you of significant changes by
              updating the date at the top of this page. Continued use of Uhambo after changes constitutes
              acceptance of the updated terms.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>11. Governing law</h2>
            <p>
              These terms are governed by the laws of the Republic of South Africa.
            </p>
          </div>

          <div className="space-y-2">
            <h2 className="text-foreground" style={{ fontSize: '16px', fontWeight: 600 }}>12. Contact</h2>
            <p>
              Questions about these terms? Email us at{' '}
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
