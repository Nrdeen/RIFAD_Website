import fs from 'node:fs';
import path from 'node:path';
import type {
  ActionTokenRow,
  ConsentEventRow,
  DeliveryAttemptRow,
  NewsletterCampaignRow,
  NewsletterSubscriberRow,
  NewsletterTemplateRow,
  SendJobRow,
  SubscriberStatus,
} from './types';

interface NewsletterJsonSnapshot {
  subscribers: NewsletterSubscriberRow[];
  consentEvents: ConsentEventRow[];
  tokens: ActionTokenRow[];
  templates: NewsletterTemplateRow[];
  campaigns: NewsletterCampaignRow[];
  deliveries: DeliveryAttemptRow[];
  sendJobs: SendJobRow[];
  webhookEvents: Array<{ payloadHash: string }>;
  suppressions: Array<{ email: string; reason: string; recordedAt: string }>;
}

const emptySnapshot = (): NewsletterJsonSnapshot => ({
  subscribers: [],
  consentEvents: [],
  tokens: [],
  templates: [],
  campaigns: [],
  deliveries: [],
  sendJobs: [],
  webhookEvents: [],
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

  async peekToken(tokenHash: string, purpose: ActionTokenRow['purpose']): Promise<ActionTokenRow | null> {
    const snap = this.read();
    const now = Date.now();
    const row = snap.tokens.find(
      (t) => t.tokenHash === tokenHash && t.purpose === purpose && !t.consumedAt && Date.parse(t.expiresAt) > now
    );
    return row ? { ...row, consumedAt: null } : null;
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

  async listRecentDeliveries(limit = 100): Promise<DeliveryAttemptRow[]> {
    return [...this.read().deliveries]
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, limit);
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

  async countCampaignsByStatus(): Promise<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const c of this.read().campaigns) out[c.status] = (out[c.status] || 0) + 1;
    return out;
  }

  async listSubscribersPaged(filter: {
    status?: SubscriberStatus | 'all';
    q?: string;
    limit: number;
    offset: number;
  }): Promise<{ rows: NewsletterSubscriberRow[]; totalCount: number }> {
    let rows = [...this.read().subscribers].sort(
      (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
    );
    if (filter.status && filter.status !== 'all') rows = rows.filter((r) => r.status === filter.status);
    if (filter.q) {
      const q = filter.q.toLowerCase();
      rows = rows.filter((r) => r.email.includes(q) || (r.source || '').toLowerCase().includes(q));
    }
    const totalCount = rows.length;
    return { rows: rows.slice(filter.offset, filter.offset + filter.limit), totalCount };
  }

  async listConsentForEmail(email: string, limit = 50): Promise<ConsentEventRow[]> {
    const e = email.toLowerCase();
    return this.read()
      .consentEvents.filter((c) => c.email === e)
      .sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt))
      .slice(0, limit);
  }

  async addSuppression(email: string, reason: string): Promise<void> {
    const snap = this.read();
    const e = email.toLowerCase();
    const idx = snap.suppressions.findIndex((s) => s.email === e);
    const row = { email: e, reason, recordedAt: new Date().toISOString() };
    if (idx >= 0) snap.suppressions[idx] = row;
    else snap.suppressions.push(row);
    const sub = snap.subscribers.find((s) => s.email === e);
    if (sub) {
      sub.status = 'suppressed';
      sub.updatedAt = row.recordedAt;
    }
    this.write(snap);
  }

  async deliveryStatsForCampaign(campaignId: string): Promise<Record<string, number>> {
    const out: Record<string, number> = {};
    for (const d of this.read().deliveries.filter((x) => x.campaignId === campaignId)) {
      out[d.status] = (out[d.status] || 0) + 1;
    }
    return out;
  }

  async listDueScheduledCampaigns(nowIso: string): Promise<NewsletterCampaignRow[]> {
    const now = Date.parse(nowIso);
    return this.read().campaigns.filter(
      (c) => c.status === 'scheduled' && c.scheduledAt && Date.parse(c.scheduledAt) <= now
    );
  }

  async enqueueSendJobs(jobs: SendJobRow[]): Promise<void> {
    const snap = this.read();
    const keys = new Set(snap.sendJobs.map((j) => j.idempotencyKey));
    for (const j of jobs) {
      if (!keys.has(j.idempotencyKey)) snap.sendJobs.push(j);
    }
    this.write(snap);
  }

  async claimSendJobs(workerId: string, limit: number, nowIso: string): Promise<SendJobRow[]> {
    const snap = this.read();
    const now = Date.parse(nowIso);
    const claimed: SendJobRow[] = [];
    for (const j of snap.sendJobs) {
      if (claimed.length >= limit) break;
      if (j.status !== 'pending' || Date.parse(j.nextAttemptAt) > now) continue;
      j.status = 'claimed';
      j.claimedAt = nowIso;
      j.claimedBy = workerId;
      j.updatedAt = nowIso;
      claimed.push({ ...j });
    }
    if (claimed.length) this.write(snap);
    return claimed;
  }

  async completeSendJob(
    id: string,
    patch: Partial<Pick<SendJobRow, 'status' | 'attemptNo' | 'nextAttemptAt' | 'lastError'>>
  ): Promise<void> {
    const snap = this.read();
    const j = snap.sendJobs.find((x) => x.id === id);
    if (!j) return;
    Object.assign(j, patch, { claimedAt: null, claimedBy: null, updatedAt: new Date().toISOString() });
    this.write(snap);
  }

  async releaseStaleClaims(staleBeforeIso: string): Promise<number> {
    const snap = this.read();
    const cutoff = Date.parse(staleBeforeIso);
    let n = 0;
    for (const j of snap.sendJobs) {
      if (j.status === 'claimed' && j.claimedAt && Date.parse(j.claimedAt) <= cutoff) {
        j.status = 'pending';
        j.claimedAt = null;
        j.claimedBy = null;
        n++;
      }
    }
    if (n) this.write(snap);
    return n;
  }

  async cancelPendingJobsForCampaign(campaignId: string): Promise<number> {
    const snap = this.read();
    let n = 0;
    for (const j of snap.sendJobs) {
      if (j.campaignId === campaignId && (j.status === 'pending' || j.status === 'claimed')) {
        j.status = 'cancelled';
        n++;
      }
    }
    if (n) this.write(snap);
    return n;
  }

  async countPendingJobs(campaignId: string): Promise<number> {
    return this.read().sendJobs.filter(
      (j) => j.campaignId === campaignId && (j.status === 'pending' || j.status === 'claimed')
    ).length;
  }

  async recordWebhookDedup(input: {
    id: string;
    provider: string;
    eventType: string;
    messageId?: string;
    email?: string;
    payloadHash: string;
    recordedAt: string;
  }): Promise<boolean> {
    const snap = this.read();
    if (snap.webhookEvents.some((e) => e.payloadHash === input.payloadHash)) return false;
    snap.webhookEvents.push({ payloadHash: input.payloadHash });
    this.write(snap);
    return true;
  }
}