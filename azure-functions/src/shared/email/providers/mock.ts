import type { EmailMessage, EmailProvider, EmailResult } from '../types';

export class MockEmailProvider implements EmailProvider {
  readonly name = 'mock';

  async send(message: EmailMessage): Promise<EmailResult> {
    const to = Array.isArray(message.to) ? message.to.join(', ') : message.to;
    console.log(`[MockEmail] To: ${to} | Subject: ${message.subject}`);
    return { success: true, messageId: `mock_${Date.now()}`, provider: 'mock' };
  }
}
