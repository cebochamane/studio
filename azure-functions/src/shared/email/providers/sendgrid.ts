/* eslint-disable @typescript-eslint/no-require-imports */
import type { EmailAddress, EmailMessage, EmailProvider, EmailResult } from '../types';

export class SendGridProvider implements EmailProvider {
  readonly name = 'sendgrid';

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
      const sg = require('@sendgrid/mail');
      sg.setApiKey(this.apiKey);
      this.client = sg;
      return this.client;
    } catch {
      throw new Error(
        'SendGrid SDK not installed. Run: npm install @sendgrid/mail',
      );
    }
  }

  async send(message: EmailMessage): Promise<EmailResult> {
    try {
      const client = this.getClient();
      const from = message.from ?? this.defaultFrom;
      const to = Array.isArray(message.to) ? message.to : [message.to];

      const [response] = await client.send({
        to,
        from: { email: from.email, name: from.name },
        replyTo: message.replyTo
          ? { email: message.replyTo.email, name: message.replyTo.name }
          : undefined,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });

      return {
        success: true,
        messageId: response?.headers?.['x-message-id'] as string | undefined,
        provider: 'sendgrid',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg, provider: 'sendgrid' };
    }
  }
}
