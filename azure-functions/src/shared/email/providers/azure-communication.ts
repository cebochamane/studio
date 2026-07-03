/* eslint-disable @typescript-eslint/no-require-imports */
import type { EmailAddress, EmailMessage, EmailProvider, EmailResult } from '../types';

export class AzureCommunicationEmailProvider implements EmailProvider {
  readonly name = 'azure-communication';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private client: any = null;

  constructor(
    private readonly connectionString: string,
    private readonly defaultFrom: EmailAddress,
  ) {}

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private getClient(): any {
    if (this.client) return this.client;
    try {
      const { EmailClient } = require('@azure/communication-email');
      this.client = new EmailClient(this.connectionString);
      return this.client;
    } catch {
      throw new Error(
        'Azure Communication Email SDK not installed. Run: npm install @azure/communication-email',
      );
    }
  }

  async send(message: EmailMessage): Promise<EmailResult> {
    try {
      const client = this.getClient();
      const from = message.from ?? this.defaultFrom;
      const to = (Array.isArray(message.to) ? message.to : [message.to]).map(
        (addr) => ({ address: addr }),
      );

      const poller = await client.beginSend({
        senderAddress: from.email,
        recipients: { to },
        content: {
          subject: message.subject,
          html: message.html,
          plainText: message.text,
        },
      });

      const result = await poller.pollUntilDone();
      const succeeded = result.status === 'Succeeded';

      return {
        success: succeeded,
        messageId: result.id,
        provider: 'azure-communication',
        error: succeeded ? undefined : (result.error?.message ?? result.status),
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { success: false, error: msg, provider: 'azure-communication' };
    }
  }
}
