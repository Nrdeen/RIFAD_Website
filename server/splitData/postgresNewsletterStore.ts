import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/client';
import { newsletterSubscribers } from '../db/schema';
import type { NewsletterStore, NewsletterSubscriber } from './types';

export class PostgresNewsletterStore implements NewsletterStore {
  readonly backend = 'postgres' as const;

  constructor(private readonly db: AppDatabase) {}

  async listAll(): Promise<NewsletterSubscriber[]> {
    const rows = await this.db.select().from(newsletterSubscribers);
    return rows.map((r) => ({
      email: r.email,
      source: r.source,
      subscribedAt: r.subscribedAt.toISOString(),
    }));
  }

  async subscribe(record: NewsletterSubscriber): Promise<'created' | 'exists'> {
    const email = record.email.toLowerCase();
    const existing = await this.db
      .select({ email: newsletterSubscribers.email })
      .from(newsletterSubscribers)
      .where(eq(newsletterSubscribers.email, email))
      .limit(1);
    if (existing.length > 0) return 'exists';
    const at = new Date(record.subscribedAt);
    await this.db.insert(newsletterSubscribers).values({
      email,
      source: record.source,
      subscribedAt: at,
      status: 'active',
      consentAt: at,
      policyVersion: 'legacy-v1',
      confirmedAt: at,
      updatedAt: at,
    });
    return 'created';
  }
}