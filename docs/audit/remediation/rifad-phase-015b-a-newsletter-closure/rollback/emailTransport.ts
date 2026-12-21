import fs from 'node:fs';
import path from 'node:path';

export type EmailCategory = 'marketing' | 'transactional_auth';

export interface OutboundEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  category: EmailCategory;
  listUnsubscribeUrl?: string;
  headers?: Record<string, string>;
}

export interface EmailTransportResult {
  ok: boolean;
  messageId?: string;
  errorCode?: string;
}

export interface EmailTransport {
  readonly provider: string;
  send(message: OutboundEmail): Promise<EmailTransportResult>;
}

export class MockEmailTransport implements EmailTransport {
  readonly provider = 'mock';

  constructor(private readonly outboxDir: string) {
    fs.mkdirSync(outboxDir, { recursive: true });
  }

  async send(message: OutboundEmail): Promise<EmailTransportResult> {
    const id = `mock_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const file = path.join(this.outboxDir, `${id}.json`);
    const payload = {
      id,
      provider: 'mock',
      at: new Date().toISOString(),
      ...message,
    };
    fs.writeFileSync(file, JSON.stringify(payload, null, 2), 'utf8');
    return { ok: true, messageId: id };
  }
}

export function resolveMarketingEmailTransport(
  env: NodeJS.ProcessEnv,
  dataDir: string
): EmailTransport | null {
  if (env.NEWSLETTER_EMERGENCY_DISABLE === 'true' || env.MARKETING_EMAIL_EMERGENCY_STOP === 'true') {
    return null;
  }
  const provider = (env.MARKETING_EMAIL_PROVIDER || 'mock').trim().toLowerCase();
  if (provider === 'mock') {
    return new MockEmailTransport(path.join(dataDir, 'mock-email-outbox'));
  }
  return null;
}

export function resolveTransactionalAuthTransport(
  env: NodeJS.ProcessEnv,
  dataDir: string
): EmailTransport | null {
  const provider = (env.TRANSACTIONAL_EMAIL_PROVIDER || env.MARKETING_EMAIL_PROVIDER || 'mock')
    .trim()
    .toLowerCase();
  if (provider === 'mock') {
    return new MockEmailTransport(path.join(dataDir, 'mock-email-outbox-auth'));
  }
  return null;
}