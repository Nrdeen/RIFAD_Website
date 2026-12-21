import fs from 'node:fs';
import path from 'node:path';
import type {
  ActionTokenRow,
  ConsentEventRow,
  DeliveryAttemptRow,
  NewsletterCampaignRow,
  NewsletterSubscriberRow,
  NewsletterTemplateRow,
  SubscriberStatus,
} from './types';

interface NewsletterJsonSnapshot {
  subscribers: NewsletterSubscriberRow[];
  consentEvents: ConsentEventRow[];
  tokens: ActionTokenRow[];
  templates: NewsletterTemplateRow[];
  campaigns: NewsletterCampaignRow[];
  deliveries: DeliveryAttemptRow[];
  suppressions: Array<{ email: string; reason: string; recordedAt: string }>;
}

const emptySnapshot = (): NewsletterJsonSnapshot => ({
  subscribers: [],
  consentEvents: [],
  tokens: [],
  templates: [],
  campaigns: [],
  deliveries: [],
  suppressions: [],
});

export class JsonNewsletterCampaignStore {
  readonly backend = 'json' as const;
  private readonly legacyPath: string;
  private readonly filePath: string;

  constructor(dataDir: string) {
    this.legacyPath = path.join(dataDir, 'newsletter-subscribers.json');
    this.filePath = path.join(dataDir, 'newsletter-campaign-store.json');
  }

  private read(): NewsletterJsonSnapshot {
    if (fs.existsSync(this.filePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
        return { ...emptySnapshot(), ...parsed };
      } catch {
        return emptySnapshot();
      }
    }
    const snap = emptySnapshot();
    if (fs.existsSync(this.legacyPath)) {
      try {
        const legacy = JSON.parse(fs.readFileSync(this.legacyPath, 'utf8'));
        if (Array.isArray(legacy)) {
          for (const row of legacy) {
            if (!row?.email) continue;
            const at = row.subscribedAt || new Date().toISOString();
            snap.subscribers.push({
              email: String(row.email).toLowerCase(),
              userId: null,
              source: row.source || 'legacy',
              status: 'active',
              subscribedAt: at,
              consentAt: at,
              policyVersion: 'legacy-v1',
              confirmedAt: at,
              unsubscribedAt: null,
              updatedAt: at,
            });
          }
        }
      } catch {
        // ignore
      }
    }
    return snap;
  }

  private write(snap: NewsletterJsonSnapshot): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(snap, null, 2), 'utf8');
    fs.renameSync(tmp, this.filePath);
  }

  async listSubscribers(): Promise<NewsletterSubscriberRow[]> {
    return this.read().subscribers;
  }

  async findSubscriber(email: string): Promise<NewsletterSubscriberRow | null> {
    const e = email.toLowerCase();
    return this.read().subscribers.find((s) => s.email === e) ?? null;
  }

  async upsertSubscriber(row: NewsletterSubscriberRow): Promise<void> {
    const snap = this.read();
    const idx = snap.subscribers.findIndex((s) => s.email === row.email);
    if (idx >= 0) snap.subscribers[idx] = row;
    else snap.subscribers.push(row);
    this.write(snap);
  }

  async appendConsent(event: ConsentEventRow): Promise<void> {
    const snap = this.read();
    snap.consentEvents.push(event);
    this.write(snap);
  }

  async saveToken(row: ActionTokenRow): Promise<void> {
    const snap = this.read();
    snap.tokens = snap.tokens.filter((t) => !(t.email === row.email && t.purpose === row.purpose));
    snap.tokens.push(row);
    this.write(snap);
  }

  async consumeToken(tokenHash: string, purpose: ActionTokenRow['purpose']): Promise<ActionTokenRow | null> {
    const snap = this.read();
    const now = Date.now();
    const row = snap.tokens.find(
      (t) => t.tokenHash === tokenHash && t.purpose === purpose && !t.consumedAt && Date.parse(t.expiresAt) > now
    );
    if (!row) return null;
    row.consumedAt = new Date().toISOString();
    this.write(snap);
    return row;
  }

  async isSuppressed(email: string): Promise<boolean> {
    const e = email.toLowerCase();
    const snap = this.read();
    return snap.suppressions.some((s) => s.email === e) || snap.subscribers.find((s) => s.email === e)?.status === 'suppressed';
  }

  async listCampaigns(): Promise<NewsletterCampaignRow[]> {
    return this.read().campaigns;
  }

  async getCampaign(id: string): Promise<NewsletterCampaignRow | null> {
    return this.read().campaigns.find((c) => c.id === id) ?? null;
  }

  async saveCampaign(row: NewsletterCampaignRow): Promise<void> {
    const snap = this.read();
    const idx = snap.campaigns.findIndex((c) => c.id === row.id);
    if (idx >= 0) snap.campaigns[idx] = row;
    else snap.campaigns.push(row);
    this.write(snap);
  }

  async appendDelivery(row: DeliveryAttemptRow): Promise<void> {
    const snap = this.read();
    if (snap.deliveries.some((d) => d.idempotencyKey === row.idempotencyKey)) return;
    snap.deliveries.push(row);
    this.write(snap);
  }

  async listDeliveries(campaignId: string): Promise<DeliveryAttemptRow[]> {
    return this.read().deliveries.filter((d) => d.campaignId === campaignId);
  }

  async listTemplates(): Promise<NewsletterTemplateRow[]> {
    return this.read().templates;
  }

  async saveTemplate(row: NewsletterTemplateRow): Promise<void> {
    const snap = this.read();
    const idx = snap.templates.findIndex((t) => t.id === row.id);
    if (idx >= 0) snap.templates[idx] = row;
    else snap.templates.push(row);
    this.write(snap);
  }

  async countByStatus(): Promise<Record<SubscriberStatus, number>> {
    const counts: Record<SubscriberStatus, number> = {
      pending: 0,
      active: 0,
      unsubscribed: 0,
      bounced: 0,
      suppressed: 0,
    };
    for (const s of this.read().subscribers) counts[s.status] = (counts[s.status] || 0) + 1;
    return counts;
  }
}