import type { EmailMessage, EmailProvider, EmailResult } from './types';

export class EmailService {
  constructor(private readonly provider: EmailProvider) {}

  get providerName(): string {
    return this.provider.name;
  }

  /**
   * Send immediately and return the result.
   *
   * Use when the caller needs confirmation before continuing — e.g. password
   * reset where you want to log a failure, or OTP delivery where the user
   * cannot proceed without the email.
   */
  async send(message: EmailMessage): Promise<EmailResult> {
    const result = await this.provider.send(message);
    if (!result.success) {
      console.error(
        `[EmailService:${this.provider.name}] Failed to send "${message.subject}" to ${String(message.to)}: ${result.error}`,
      );
    }
    return result;
  }

  /**
   * Enqueue for background delivery — returns immediately, never throws.
   *
   * Use when the HTTP response should not be held open waiting for email
   * delivery, e.g. sending a welcome/verification email after signup.
   * Failures are logged but do not surface to the caller.
   */
  enqueue(message: EmailMessage): void {
    void this.provider
      .send(message)
      .then((result) => {
        if (!result.success) {
          console.error(
            `[EmailService:${this.provider.name}] Background send failed — "${message.subject}" to ${String(message.to)}: ${result.error}`,
          );
        }
      })
      .catch((err: unknown) => {
        console.error(
          `[EmailService:${this.provider.name}] Background send threw — "${message.subject}" to ${String(message.to)}:`,
          err,
        );
      });
  }
}
