import { createEmailProvider } from './factory';
import { EmailService } from './service';

export type { EmailAddress, EmailMessage, EmailProvider, EmailResult } from './types';
export { EmailService } from './service';

// ─── Singleton ────────────────────────────────────────────────────────────────

let _service: EmailService | null = null;

/**
 * Returns the shared EmailService instance, initializing it on first call.
 * The provider is selected from environment variables — see factory.ts.
 */
export function getEmailService(): EmailService {
  if (!_service) {
    const provider = createEmailProvider();
    _service = new EmailService(provider);
    console.log(`[EmailService] Initialized with provider: ${provider.name}`);
  }
  return _service;
}

/** Reset the singleton — only useful in tests. */
export function resetEmailService(): void {
  _service = null;
}

// ─── Token utility ────────────────────────────────────────────────────────────

/* eslint-disable @typescript-eslint/no-require-imports */
export function generateSecureToken(length = 32): string {
  const crypto = require('crypto') as typeof import('crypto');
  return crypto.randomBytes(length).toString('hex').slice(0, length);
}

// ─── Convenience senders ─────────────────────────────────────────────────────
//
// These wrap the singleton service with the email templates used across the
// app. Callers import these functions and need not know which provider is
// active or how the service is initialised.
//
// Delivery strategy:
//   sendVerificationEmail  → enqueue (non-blocking)
//     The user gets an HTTP response immediately; the email arrives shortly
//     after. The token is already persisted in the DB so a slight delay is safe.
//
//   sendPasswordResetEmail → send (blocking)
//     The user is actively waiting to receive the link. We return success only
//     after we have confirmation (or a logged failure) from the provider.

const FRONTEND_URL = (): string =>
  process.env.FRONTEND_URL ?? 'https://uhambo.io';

export async function sendUniversityVerificationCode(
  email: string,
  code: string,
  universityName: string,
): Promise<boolean> {
  getEmailService().enqueue({
    to: email,
    subject: `${code} — your Uhambo verification code`,
    html: universityCodeHtml(code, universityName),
    text: `Your Uhambo verification code is: ${code}\n\nThis code expires in 10 minutes.`,
  });
  return true;
}

export async function sendVerificationEmail(
  email: string,
  userId: string,
  token: string,
): Promise<boolean> {
  const url = `${FRONTEND_URL()}/verify-email?token=${token}&userId=${userId}`;

  getEmailService().enqueue({
    to: email,
    subject: 'Verify your Uhambo email',
    html: verificationHtml(url),
    text: `Verify your email: ${url}\n\nThis link expires in 24 hours.`,
  });

  return true;
}

export async function sendPasswordResetEmail(
  email: string,
  _userId: string,
  token: string,
): Promise<boolean> {
  const url = `${FRONTEND_URL()}/reset-password?token=${token}`;

  const result = await getEmailService().send({
    to: email,
    subject: 'Reset your Uhambo password',
    html: passwordResetHtml(url),
    text: `Reset your password: ${url}\n\nThis link expires in 1 hour. If you didn't request this, ignore this email.`,
  });

  return result.success;
}

// ─── HTML templates ───────────────────────────────────────────────────────────

function universityCodeHtml(code: string, universityName: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:40px 20px;font-family:Georgia,serif;background:#f9f9f9;color:#111">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #e5e5e5;border-radius:12px;overflow:hidden">
        <tr><td style="padding:40px 48px 32px">
          <p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#888">Uhambo</p>
          <h1 style="margin:0 0 24px;font-size:28px;font-weight:500;line-height:1.2">Your verification code</h1>
          <p style="margin:0 0 24px;font-size:16px;line-height:1.6;color:#444">
            Enter this code to verify your ${universityName} email and sign in to Uhambo:
          </p>
          <div style="background:#f5f5f5;border-radius:12px;padding:24px;text-align:center;margin-bottom:24px">
            <span style="font-size:42px;font-weight:700;letter-spacing:0.2em;color:#111;font-family:monospace">${code}</span>
          </div>
          <p style="margin:0;font-size:13px;color:#888">This code expires in 10 minutes. Do not share it with anyone.</p>
        </td></tr>
        <tr><td style="padding:20px 48px;border-top:1px solid #f0f0f0">
          <p style="margin:0;font-size:12px;color:#bbb">
            If you didn't request this, you can safely ignore this email.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function verificationHtml(url: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:40px 20px;font-family:Georgia,serif;background:#f9f9f9;color:#111">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #e5e5e5;border-radius:12px;overflow:hidden">
        <tr><td style="padding:40px 48px 32px">
          <p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#888">Uhambo</p>
          <h1 style="margin:0 0 24px;font-size:28px;font-weight:500;line-height:1.2">Verify your email</h1>
          <p style="margin:0 0 32px;font-size:16px;line-height:1.6;color:#444">
            Welcome! Click the button below to verify your email address and get started.
          </p>
          <a href="${url}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:14px 28px;border-radius:999px;font-size:15px;font-family:Georgia,serif">
            Verify email
          </a>
          <p style="margin:32px 0 0;font-size:13px;color:#888;line-height:1.5">
            Or copy this link into your browser:<br>
            <span style="color:#555;word-break:break-all">${url}</span>
          </p>
          <p style="margin:16px 0 0;font-size:12px;color:#aaa">This link expires in 24 hours.</p>
        </td></tr>
        <tr><td style="padding:20px 48px;border-top:1px solid #f0f0f0">
          <p style="margin:0;font-size:12px;color:#bbb">
            If you didn't create a Uhambo account, you can safely ignore this email.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

function passwordResetHtml(url: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:40px 20px;font-family:Georgia,serif;background:#f9f9f9;color:#111">
  <table width="100%" cellpadding="0" cellspacing="0">
    <tr><td align="center">
      <table width="560" cellpadding="0" cellspacing="0" style="background:#fff;border:1px solid #e5e5e5;border-radius:12px;overflow:hidden">
        <tr><td style="padding:40px 48px 32px">
          <p style="margin:0 0 4px;font-size:12px;letter-spacing:.1em;text-transform:uppercase;color:#888">Uhambo</p>
          <h1 style="margin:0 0 24px;font-size:28px;font-weight:500;line-height:1.2">Reset your password</h1>
          <p style="margin:0 0 32px;font-size:16px;line-height:1.6;color:#444">
            We received a request to reset your Uhambo password. Click the button below — this link expires in 1 hour.
          </p>
          <a href="${url}" style="display:inline-block;background:#111;color:#fff;text-decoration:none;padding:14px 28px;border-radius:999px;font-size:15px;font-family:Georgia,serif">
            Reset password
          </a>
          <p style="margin:32px 0 0;font-size:13px;color:#888;line-height:1.5">
            Or copy this link into your browser:<br>
            <span style="color:#555;word-break:break-all">${url}</span>
          </p>
          <p style="margin:16px 0 0;font-size:12px;color:#aaa">Link expires in 1 hour.</p>
        </td></tr>
        <tr><td style="padding:20px 48px;border-top:1px solid #f0f0f0">
          <p style="margin:0;font-size:12px;color:#bbb">
            If you didn't request a password reset, you can safely ignore this email. Your password has not been changed.
          </p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}
