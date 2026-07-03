import type { EmailAddress, EmailProvider } from './types';
import { AzureCommunicationEmailProvider } from './providers/azure-communication';
import { MockEmailProvider } from './providers/mock';
import { ResendProvider } from './providers/resend';
import { SendGridProvider } from './providers/sendgrid';

function defaultFrom(): EmailAddress {
  return {
    email: process.env.EMAIL_FROM ?? 'noreply@uhambo.io',
    name: process.env.EMAIL_FROM_NAME ?? 'Uhambo',
  };
}

/**
 * Auto-selects a provider based on environment variables.
 *
 * Priority order:
 *   SENDGRID_API_KEY                      → SendGrid
 *   RESEND_API_KEY                        → Resend
 *   AZURE_COMMUNICATION_CONNECTION_STRING → Azure Communication Services
 *   (none)                                → Mock (logs to console)
 *
 * To force a specific provider, set EMAIL_PROVIDER=sendgrid|resend|azure|mock.
 */
export function createEmailProvider(): EmailProvider {
  const from = defaultFrom();
  const forced = process.env.EMAIL_PROVIDER?.toLowerCase();

  if (forced === 'sendgrid' || (!forced && process.env.SENDGRID_API_KEY)) {
    const key = process.env.SENDGRID_API_KEY;
    if (!key) throw new Error('EMAIL_PROVIDER=sendgrid but SENDGRID_API_KEY is not set');
    return new SendGridProvider(key, from);
  }

  if (forced === 'resend' || (!forced && process.env.RESEND_API_KEY)) {
    const key = process.env.RESEND_API_KEY;
    if (!key) throw new Error('EMAIL_PROVIDER=resend but RESEND_API_KEY is not set');
    return new ResendProvider(key, from);
  }

  if (forced === 'azure' || (!forced && process.env.AZURE_COMMUNICATION_CONNECTION_STRING)) {
    const conn = process.env.AZURE_COMMUNICATION_CONNECTION_STRING;
    if (!conn) throw new Error('EMAIL_PROVIDER=azure but AZURE_COMMUNICATION_CONNECTION_STRING is not set');
    return new AzureCommunicationEmailProvider(conn, from);
  }

  if (forced === 'mock' || !forced) {
    if (process.env.NODE_ENV === 'production') {
      console.warn(
        '[EmailService] No email provider configured — all emails will be logged to console and NOT delivered.',
      );
    }
    return new MockEmailProvider();
  }

  throw new Error(`Unknown EMAIL_PROVIDER value: "${process.env.EMAIL_PROVIDER}". Expected: sendgrid | resend | azure | mock`);
}
