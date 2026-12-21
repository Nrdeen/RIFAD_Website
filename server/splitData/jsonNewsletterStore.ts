import fs from 'node:fs';
import path from 'node:path';
import type { NewsletterStore, NewsletterSubscriber } from './types';

export class JsonNewsletterStore implements NewsletterStore {
  readonly backend = 'json' as const;
  private readonly filePath: string;

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'newsletter-subscribers.json');
  }

  private readRaw(): NewsletterSubscriber[] {
    if (!fs.existsSync(this.filePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeRaw(records: NewsletterSubscriber[]): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(records.slice(-2000), null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  async listAll(): Promise<NewsletterSubscriber[]> {
    return this.readRaw();
  }

  async subscribe(record: NewsletterSubscriber): Promise<'created' | 'exists'> {
    const existing = this.readRaw();
    const email = record.email.toLowerCase();
    if (existing.some((r) => r.email.toLowerCase() === email)) return 'exists';
    existing.push({ ...record, email });
    this.writeRaw(existing);
    return 'created';
  }
}