/* eslint-disable @typescript-eslint/no-require-imports */
import type { EmailAddress, EmailMessage, EmailProvider, EmailResult } from '../types';

export class ResendProvider implements EmailProvider {
  readonly name = 'resend';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private client: any = null;

  constructor(
    private readonly apiKey: string,
    private readonly defaultFrom: EmailAddress,
  ) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private getClient(): any {
    if (this.client) return this.client;
    try {
      const { Resend } = require('resend');
      this.client = new Resend(this.apiKey);
      return this.client;
    } catch {
      throw new Error('Resend SDK not installed. Run: npm install resend');
    }
  }

  async send(message: EmailMessage): Promise<EmailResult> {
    try {
      const client = this.getClient();
      const from = message.from ?? this.defaultFrom;
      const fromStr = from.name ? `${from.name} <${from.email}>` : from.email;
      const to = Array.isArray(message.to) ? message.to : [message.to];

      const { data, error } = await client.emails.send({
        from: fromStr,
        to,
        reply_to: message.replyTo?.email,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });

      if (error) {
        return { success: false, error: error.message, provider: 'resend' };
      }

      return { success: true, messageId: data?.id, provider: 'resend' };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg, provider: 'resend' };
    }
  }
}
