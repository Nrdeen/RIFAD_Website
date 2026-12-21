import crypto from 'node:crypto';
import type { EmailTransport } from './emailTransport';
import { wrapNewsletterHtml, wrapNewsletterText, type NewsletterBrandConfig } from './brandTemplate';
import type { NewsletterCampaignStore } from './factory';
import { formatRiyadhForAdmin, parseRiyadhLocalInput } from './riyadhSchedule';
import { hashToken, mintActionToken } from './tokens';
import type { NewsletterWorkerConfig } from './workerConfig';
import {
  NEWSLETTER_POLICY_VERSION,
  type NewsletterCampaignRow,
  type NewsletterSubscriberRow,
  type PublicSubscribeInput,
  type PublicSubscribeResult,
  type SendJobRow,
  type SubscriberStatus,
} from './types';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TOKEN_TTL_MS = 48 * 60 * 60 * 1000;

export interface NewsletterServiceDeps {
  store: NewsletterCampaignStore;
  marketingTransport: EmailTransport | null;
  appPublicUrl: string;
  brandNameAr: string;
  brandNameEn: string;
  workerConfig?: NewsletterWorkerConfig;
}

type ExtendedStore = NewsletterCampaignStore & {
  countCampaignsByStatus?: () => Promise<Record<string, number>>;
  listSubscribersPaged?: (f: {
    status?: SubscriberStatus | 'all';
    q?: string;
    limit: number;
    offset: number;
  }) => Promise<{ rows: NewsletterSubscriberRow[]; totalCount: number }>;
  listConsentForEmail?: (email: string, limit?: number) => Promise<import('./types').ConsentEventRow[]>;
  deliveryStatsForCampaign?: (campaignId: string) => Promise<Record<string, number>>;
  listDueScheduledCampaigns?: (nowIso: string) => Promise<NewsletterCampaignRow[]>;
  enqueueSendJobs?: (jobs: SendJobRow[]) => Promise<void>;
  claimSendJobs?: (workerId: string, limit: number, nowIso: string) => Promise<SendJobRow[]>;
  completeSendJob?: (
    id: string,
    patch: Partial<Pick<SendJobRow, 'status' | 'attemptNo' | 'nextAttemptAt' | 'lastError'>>
  ) => Promise<void>;
  releaseStaleClaims?: (staleBeforeIso: string) => Promise<number>;
  cancelPendingJobsForCampaign?: (campaignId: string) => Promise<number>;
  countPendingJobs?: (campaignId: string) => Promise<number>;
  addSuppression?: (email: string, reason: string) => Promise<void>;
  recordWebhookDedup?: (input: {
    id: string;
    provider: string;
    eventType: string;
    messageId?: string;
    email?: string;
    payloadHash: string;
    recordedAt: string;
  }) => Promise<boolean>;
};

export function normalizeNewsletterEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateNewsletterEmail(raw: string): string {
  const email = normalizeNewsletterEmail(raw);
  if (!EMAIL_RE.test(email) || email.length > 190) {
    throw Object.assign(new Error('invalid_email'), { code: 'invalid_email' });
  }
  if (email.includes('\r') || email.includes('\n')) {
    throw Object.assign(new Error('header_injection'), { code: 'header_injection' });
  }
  return email;
}

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class NewsletterService {
  constructor(private readonly deps: NewsletterServiceDeps) {}

  private get store(): ExtendedStore {
    return this.deps.store as ExtendedStore;
  }

  private brand(): NewsletterBrandConfig {
    return { nameAr: this.deps.brandNameAr, nameEn: this.deps.brandNameEn };
  }

  get policyVersion(): string {
    return NEWSLETTER_POLICY_VERSION;
  }

  get providerStatus(): { provider: string | null; emergencyDisabled: boolean } {
    const transport = this.deps.marketingTransport;
    return {
      provider: transport?.provider ?? null,
      emergencyDisabled: !transport,
    };
  }

  async subscribePublic(input: PublicSubscribeInput): Promise<PublicSubscribeResult> {
    if (!input.consent) {
      throw Object.assign(new Error('consent_required'), { code: 'consent_required' });
    }
    if (input.policyVersion !== NEWSLETTER_POLICY_VERSION) {
      throw Object.assign(new Error('policy_version'), { code: 'policy_version' });
    }
    const email = validateNewsletterEmail(input.email);
    const now = new Date().toISOString();
    const existing = await this.deps.store.findSubscriber(email);

    if (existing?.status === 'active' || existing?.status === 'pending') {
      return { ok: true, state: 'already_active', email };
    }

    if (existing?.status === 'suppressed' || (await this.deps.store.isSuppressed(email))) {
      return { ok: true, state: 'already_active', email };
    }

    const row: NewsletterSubscriberRow = {
      email,
      userId: input.userId,
      source: input.source,
      status: 'pending',
      subscribedAt: existing?.subscribedAt || now,
      consentAt: now,
      policyVersion: NEWSLETTER_POLICY_VERSION,
      confirmedAt: null,
      unsubscribedAt: null,
      updatedAt: now,
    };
    await this.deps.store.upsertSubscriber(row);
    await this.deps.store.appendConsent({
      id: newId('nlc'),
      email,
      userId: input.userId,
      action: existing?.status === 'unsubscribed' ? 'resubscribe_request' : 'subscribe',
      policyVersion: NEWSLETTER_POLICY_VERSION,
      source: input.source,
      recordedAt: now,
    });

    const sent = await this.sendConfirmEmail(email);
    if (!sent) {
      throw Object.assign(new Error('email_unavailable'), { code: 'email_unavailable' });
    }

    return {
      ok: true,
      state: existing?.status === 'unsubscribed' ? 'reactivated_pending' : 'pending_confirmation',
      email,
    };
  }

  private async sendConfirmEmail(email: string): Promise<boolean> {
    const transport = this.deps.marketingTransport;
    if (!transport) return false;
    const raw = mintActionToken();
    const tokenHash = hashToken(raw);
    const expiresAt = new Date(Date.now() + TOKEN_TTL_MS).toISOString();
    await this.deps.store.saveToken({
      tokenHash,
      email,
      purpose: 'confirm',
      expiresAt,
      consumedAt: null,
      createdAt: new Date().toISOString(),
    });
    const confirmUrl = `${this.deps.appPublicUrl}/newsletter/confirm?token=${encodeURIComponent(raw)}`;
    const unsubRaw = mintActionToken();
    await this.deps.store.saveToken({
      tokenHash: hashToken(unsubRaw),
      email,
      purpose: 'unsubscribe',
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      consumedAt: null,
      createdAt: new Date().toISOString(),
    });
    const unsubUrl = `${this.deps.appPublicUrl}/newsletter/unsubscribe?token=${encodeURIComponent(unsubRaw)}`;
    const result = await transport.send({
      to: email,
      subject: `تأكيد اشتراك ${this.deps.brandNameAr}`,
      category: 'marketing',
      listUnsubscribeUrl: unsubUrl,
      headers: { 'List-Unsubscribe': `<${unsubUrl}>` },
      text: `يرجى تأكيد اشتراكك: ${confirmUrl}`,
      html: `<div dir="rtl"><p>يرجى تأكيد اشتراكك في نشرة ${escapeHtml(this.deps.brandNameAr)}.</p><p><a href="${escapeHtml(confirmUrl)}">تأكيد الاشتراك</a></p></div>`,
    });
    return result.ok;
  }

  async confirmSubscription(rawToken: string): Promise<'confirmed' | 'invalid'> {
    const tokenHash = hashToken(rawToken.trim());
    const token = await this.deps.store.consumeToken(tokenHash, 'confirm');
    if (!token) return 'invalid';
    const sub = await this.deps.store.findSubscriber(token.email);
    if (!sub) return 'invalid';
    const now = new Date().toISOString();
    await this.deps.store.upsertSubscriber({
      ...sub,
      status: 'active',
      confirmedAt: now,
      updatedAt: now,
      unsubscribedAt: null,
    });
    await this.deps.store.appendConsent({
      id: newId('nlc'),
      email: token.email,
      userId: sub.userId,
      action: 'confirm',
      policyVersion: sub.policyVersion,
      source: sub.source,
      recordedAt: now,
    });
    return 'confirmed';
  }

  async unsubscribe(rawToken: string): Promise<'ok' | 'invalid'> {
    const tokenHash = hashToken(rawToken.trim());
    const token = await this.deps.store.consumeToken(tokenHash, 'unsubscribe');
    if (!token) return 'invalid';
    const sub = await this.deps.store.findSubscriber(token.email);
    const now = new Date().toISOString();
    if (sub) {
      await this.deps.store.upsertSubscriber({
        ...sub,
        status: 'unsubscribed',
        unsubscribedAt: now,
        updatedAt: now,
      });
    }
    await this.deps.store.appendConsent({
      id: newId('nlc'),
      email: token.email,
      userId: sub?.userId ?? null,
      action: 'unsubscribe',
      policyVersion: sub?.policyVersion || NEWSLETTER_POLICY_VERSION,
      source: sub?.source || 'token',
      recordedAt: now,
    });
    return 'ok';
  }

  async listSubscribersForAdmin(filter: {
    status?: SubscriberStatus | 'all';
    q?: string;
    limit: number;
    offset: number;
  }) {
    if (this.store.listSubscribersPaged) {
      const { rows, totalCount } = await this.store.listSubscribersPaged(filter);
      return {
        subscribers: rows,
        totalCount,
        hasMore: filter.offset + rows.length < totalCount,
        nextOffset: filter.offset + rows.length < totalCount ? filter.offset + rows.length : null,
      };
    }
    const all = await this.deps.store.listSubscribers();
    let rows = all.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    if (filter.status && filter.status !== 'all') {
      rows = rows.filter((r) => r.status === filter.status);
    }
    if (filter.q) {
      const q = filter.q.toLowerCase();
      rows = rows.filter((r) => r.email.includes(q) || (r.source || '').toLowerCase().includes(q));
    }
    const page = rows.slice(filter.offset, filter.offset + filter.limit);
    return {
      subscribers: page,
      totalCount: rows.length,
      hasMore: filter.offset + page.length < rows.length,
      nextOffset: filter.offset + page.length < rows.length ? filter.offset + page.length : null,
    };
  }

  async overviewMetrics() {
    const counts = await this.deps.store.countByStatus();
    let campaignCounts: Record<string, number> = {};
    try {
      if (this.store.countCampaignsByStatus) {
        campaignCounts = await this.store.countCampaignsByStatus();
      } else {
        const campaigns = await this.deps.store.listCampaigns();
        for (const c of campaigns) campaignCounts[c.status] = (campaignCounts[c.status] || 0) + 1;
      }
    } catch {
      campaignCounts = { unavailable: 1 };
    }
    return {
      subscribers: counts,
      campaigns: {
        draft: campaignCounts.draft || 0,
        scheduled: campaignCounts.scheduled || 0,
        sending: campaignCounts.sending || 0,
        sent: campaignCounts.sent || 0,
        cancelled: campaignCounts.cancelled || 0,
      },
      provider: this.providerStatus,
      workerEnabled: this.deps.workerConfig?.workerEnabled === true,
      adminTimezone: 'Asia/Riyadh',
    };
  }

  async consentHistoryForAdmin(email: string) {
    if (!this.store.listConsentForEmail) return [];
    return this.store.listConsentForEmail(email);
  }

  async previewUnsubscribeToken(rawToken: string): Promise<'valid' | 'invalid'> {
    if (!rawToken.trim()) return 'invalid';
    const store = this.deps.store as {
      peekToken?: (h: string, p: 'unsubscribe') => Promise<unknown>;
    };
    if (!store.peekToken) return 'valid';
    const tokenHash = hashToken(rawToken.trim());
    const row = await store.peekToken.call(this.deps.store, tokenHash, 'unsubscribe');
    return row ? 'valid' : 'invalid';
  }

  async saveCampaignDraft(
    input: Partial<NewsletterCampaignRow> & { name: string },
    actorId: string
  ): Promise<NewsletterCampaignRow> {
    const now = new Date().toISOString();
    const existing = input.id ? await this.deps.store.getCampaign(input.id) : null;
    const row: NewsletterCampaignRow = {
      id: existing?.id || newId('ncm'),
      name: input.name.slice(0, 160),
      status: input.status || existing?.status || 'draft',
      templateId: input.templateId ?? existing?.templateId ?? null,
      subjectAr: input.subjectAr ?? existing?.subjectAr ?? '',
      subjectEn: input.subjectEn ?? existing?.subjectEn ?? '',
      htmlAr: input.htmlAr ?? existing?.htmlAr ?? '',
      htmlEn: input.htmlEn ?? existing?.htmlEn ?? '',
      textAr: input.textAr ?? existing?.textAr ?? '',
      textEn: input.textEn ?? existing?.textEn ?? '',
      recipientFilter: input.recipientFilter ?? existing?.recipientFilter ?? { status: ['active'] },
      scheduledAt: input.scheduledAt ?? existing?.scheduledAt ?? null,
      sendConfirmedAt: existing?.sendConfirmedAt ?? null,
      sendConfirmedBy: existing?.sendConfirmedBy ?? null,
      sendConfirmedVersion: existing?.sendConfirmedVersion ?? null,
      createdBy: existing?.createdBy ?? actorId,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      sentAt: existing?.sentAt ?? null,
    };
    await this.deps.store.saveCampaign(row);
    return row;
  }

  async sendCampaign(
    campaignId: string,
    confirm: { confirmed: boolean; version: number; recipientCount: number },
    actorId: string
  ): Promise<{ sent: number; failed: number; skipped: number; queued?: number }> {
    if (!confirm.confirmed) {
      throw Object.assign(new Error('confirm_required'), { code: 'confirm_required' });
    }
    const campaign = await this.deps.store.getCampaign(campaignId);
    if (!campaign) throw Object.assign(new Error('not_found'), { code: 'not_found' });
    if (campaign.status === 'sent') {
      throw Object.assign(new Error('already_sent'), { code: 'already_sent' });
    }
    const transport = this.deps.marketingTransport;
    if (!transport) {
      throw Object.assign(new Error('email_unavailable'), { code: 'email_unavailable' });
    }

    const statuses = campaign.recipientFilter.status ?? ['active'];
    const recipients = (await this.deps.store.listSubscribers()).filter((s) => statuses.includes(s.status));
    if (confirm.version !== (campaign.sendConfirmedVersion ?? 0) + 1) {
      throw Object.assign(new Error('stale_confirm'), { code: 'stale_confirm' });
    }
    if (confirm.recipientCount !== recipients.length) {
      throw Object.assign(new Error('recipient_mismatch'), { code: 'recipient_mismatch' });
    }

    const now = new Date().toISOString();
    campaign.sendConfirmedAt = now;
    campaign.sendConfirmedBy = actorId;
    campaign.sendConfirmedVersion = confirm.version;
    campaign.updatedAt = now;

    const useQueue = this.deps.workerConfig?.workerEnabled && this.store.enqueueSendJobs;
    if (useQueue) {
      campaign.status = 'sending';
      await this.deps.store.saveCampaign(campaign);
      const jobs = await this.buildSendJobs(campaign, recipients, confirm.version, now);
      await this.store.enqueueSendJobs!(jobs);
      return { sent: 0, failed: 0, skipped: jobs.length === 0 ? recipients.length : 0, queued: jobs.length };
    }

    campaign.status = 'sending';
    await this.deps.store.saveCampaign(campaign);

    let sent = 0;
    let failed = 0;
    let skipped = 0;

    for (const sub of recipients) {
      if (sub.status !== 'active') {
        skipped++;
        continue;
      }
      if (await this.deps.store.isSuppressed(sub.email)) {
        skipped++;
        continue;
      }
      const unsubRaw = mintActionToken();
      await this.deps.store.saveToken({
        tokenHash: hashToken(unsubRaw),
        email: sub.email,
        purpose: 'unsubscribe',
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        consumedAt: null,
        createdAt: now,
      });
      const unsubUrl = `${this.deps.appPublicUrl}/newsletter/unsubscribe?token=${encodeURIComponent(unsubRaw)}`;
      const idempotencyKey = `${campaign.id}:${sub.email}:${confirm.version}`;
      const deliveryId = newId('ndl');
      const useAr = sub.source !== 'en' && sub.source !== 'home-en';
      const locale = useAr ? 'ar' : 'en';
      const subject = useAr ? campaign.subjectAr : campaign.subjectEn;
      const html = wrapNewsletterHtml(useAr ? campaign.htmlAr : campaign.htmlEn, { locale, brand: this.brand() });
      const text = wrapNewsletterText(useAr ? campaign.textAr : campaign.textEn, this.brand(), locale);
      const result = await transport.send({
        to: sub.email,
        subject,
        html,
        text,
        category: 'marketing',
        listUnsubscribeUrl: unsubUrl,
        headers: { 'List-Unsubscribe': `<${unsubUrl}>` },
      });
      await this.deps.store.appendDelivery({
        id: deliveryId,
        campaignId: campaign.id,
        email: sub.email,
        status: result.ok ? 'sent' : 'failed',
        attemptNo: 1,
        errorCode: result.errorCode ?? null,
        idempotencyKey,
        createdAt: now,
        completedAt: now,
      });
      if (result.ok) sent++;
      else failed++;
    }

    campaign.status = 'sent';
    campaign.sentAt = new Date().toISOString();
    campaign.updatedAt = campaign.sentAt;
    await this.deps.store.saveCampaign(campaign);
    return { sent, failed, skipped };
  }

  async listCampaigns(): Promise<NewsletterCampaignRow[]> {
    return this.deps.store.listCampaigns();
  }

  async updateCampaignDraft(
    campaignId: string,
    input: Partial<NewsletterCampaignRow>,
    actorId: string
  ): Promise<NewsletterCampaignRow> {
    const existing = await this.deps.store.getCampaign(campaignId);
    if (!existing) throw Object.assign(new Error('not_found'), { code: 'not_found' });
    if (existing.status === 'sent' || existing.status === 'sending') {
      throw Object.assign(new Error('invalid_state'), { code: 'invalid_state' });
    }
    return this.saveCampaignDraft({ ...input, id: campaignId, name: input.name || existing.name }, actorId);
  }

  async listTemplates() {
    return this.deps.store.listTemplates();
  }

  async saveTemplate(row: import('./types').NewsletterTemplateRow) {
    await this.deps.store.saveTemplate(row);
    return row;
  }

  async listRecentDeliveries(limit = 100) {
    const store = this.deps.store as { listRecentDeliveries?: (n: number) => Promise<import('./types').DeliveryAttemptRow[]> };
    if (store.listRecentDeliveries) return store.listRecentDeliveries(limit);
    const campaigns = await this.deps.store.listCampaigns();
    const rows: import('./types').DeliveryAttemptRow[] = [];
    for (const c of campaigns) {
      rows.push(...(await this.deps.store.listDeliveries(c.id)));
    }
    return rows.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, limit);
  }

  async eligibleRecipientCount(statuses: SubscriberStatus[] = ['active']): Promise<number> {
    const page = await this.listSubscribersForAdmin({ status: 'all', limit: 1, offset: 0 });
    if (statuses.length === 1 && statuses[0] === 'active') {
      const active = await this.listSubscribersForAdmin({ status: 'active', limit: 1, offset: 0 });
      return active.totalCount;
    }
    const all = await this.deps.store.listSubscribers();
    return all.filter((s) => statuses.includes(s.status)).length;
  }

  async scheduleCampaign(
    campaignId: string,
    input: {
      confirmed: boolean;
      version: number;
      recipientCount: number;
      scheduledAtRiyadh: string;
    },
    actorId: string
  ): Promise<NewsletterCampaignRow> {
    if (!input.confirmed) {
      throw Object.assign(new Error('confirm_required'), { code: 'confirm_required' });
    }
    const campaign = await this.deps.store.getCampaign(campaignId);
    if (!campaign) throw Object.assign(new Error('not_found'), { code: 'not_found' });
    if (campaign.status === 'sent' || campaign.status === 'sending') {
      throw Object.assign(new Error('invalid_state'), { code: 'invalid_state' });
    }
    const utc = parseRiyadhLocalInput(input.scheduledAtRiyadh);
    if (!utc) throw Object.assign(new Error('invalid_schedule'), { code: 'invalid_schedule' });
    if (utc.getTime() <= Date.now()) {
      throw Object.assign(new Error('schedule_past'), { code: 'schedule_past' });
    }
    const statuses = campaign.recipientFilter.status ?? ['active'];
    const recipients = (await this.deps.store.listSubscribers()).filter((s) => statuses.includes(s.status));
    if (input.version !== (campaign.sendConfirmedVersion ?? 0) + 1) {
      throw Object.assign(new Error('stale_confirm'), { code: 'stale_confirm' });
    }
    if (input.recipientCount !== recipients.length) {
      throw Object.assign(new Error('recipient_mismatch'), { code: 'recipient_mismatch' });
    }
    const now = new Date().toISOString();
    campaign.status = 'scheduled';
    campaign.scheduledAt = utc.toISOString();
    campaign.sendConfirmedAt = now;
    campaign.sendConfirmedBy = actorId;
    campaign.sendConfirmedVersion = input.version;
    campaign.updatedAt = now;
    await this.deps.store.saveCampaign(campaign);
    return {
      ...campaign,
      scheduledAtRiyadh: formatRiyadhForAdmin(utc),
    } as NewsletterCampaignRow & { scheduledAtRiyadh: string };
  }

  async cancelScheduledCampaign(campaignId: string, actorId: string): Promise<void> {
    void actorId;
    const campaign = await this.deps.store.getCampaign(campaignId);
    if (!campaign) throw Object.assign(new Error('not_found'), { code: 'not_found' });
    if (campaign.status !== 'scheduled' && campaign.status !== 'sending') {
      throw Object.assign(new Error('invalid_state'), { code: 'invalid_state' });
    }
    await this.store.cancelPendingJobsForCampaign?.(campaignId);
    campaign.status = 'cancelled';
    campaign.scheduledAt = null;
    campaign.updatedAt = new Date().toISOString();
    await this.deps.store.saveCampaign(campaign);
  }

  async campaignDeliveryStats(campaignId: string): Promise<Record<string, number>> {
    if (this.store.deliveryStatsForCampaign) return this.store.deliveryStatsForCampaign(campaignId);
    const deliveries = await this.deps.store.listDeliveries(campaignId);
    const out: Record<string, number> = {};
    for (const d of deliveries) out[d.status] = (out[d.status] || 0) + 1;
    return out;
  }

  private async buildSendJobs(
    campaign: NewsletterCampaignRow,
    recipients: NewsletterSubscriberRow[],
    version: number,
    nowIso: string
  ): Promise<SendJobRow[]> {
    const jobs: SendJobRow[] = [];
    for (const sub of recipients) {
      if (sub.status !== 'active') continue;
      if (await this.deps.store.isSuppressed(sub.email)) continue;
      jobs.push({
        id: newId('nsj'),
        campaignId: campaign.id,
        email: sub.email,
        status: 'pending',
        attemptNo: 0,
        nextAttemptAt: nowIso,
        claimedAt: null,
        claimedBy: null,
        idempotencyKey: `${campaign.id}:${sub.email}:${version}`,
        lastError: null,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
    return jobs;
  }

  async runWorkerTick(now: Date, config: NewsletterWorkerConfig): Promise<{ jobs: number; scheduled: number }> {
    if (!config.workerEnabled) return { jobs: 0, scheduled: 0 };
    const nowIso = now.toISOString();
    const staleBefore = new Date(now.getTime() - config.staleClaimMs).toISOString();
  await this.store.releaseStaleClaims?.(staleBefore);

    let scheduled = 0;
    const due = (await this.store.listDueScheduledCampaigns?.(nowIso)) || [];
    for (const c of due) {
      if (c.sendConfirmedVersion == null) continue;
      const statuses = c.recipientFilter.status ?? ['active'];
      const recipients = (await this.deps.store.listSubscribers()).filter((s) => statuses.includes(s.status));
      c.status = 'sending';
      c.updatedAt = nowIso;
      await this.deps.store.saveCampaign(c);
      await this.store.enqueueSendJobs?.(
        await this.buildSendJobs(c, recipients, c.sendConfirmedVersion, nowIso)
      );
      scheduled++;
    }

    let processed = 0;
    const workerId = `nw_${process.pid}`;
    const batch = (await this.store.claimSendJobs?.(workerId, config.sendRatePerTick, nowIso)) || [];
    for (const job of batch) {
      await this.processSendJob(job, config);
      processed++;
    }

    for (const c of await this.deps.store.listCampaigns()) {
      if (c.status !== 'sending') continue;
      const pending = (await this.store.countPendingJobs?.(c.id)) ?? 0;
      if (pending === 0) {
        c.status = 'sent';
        c.sentAt = nowIso;
        c.updatedAt = nowIso;
        await this.deps.store.saveCampaign(c);
      }
    }

    return { jobs: processed, scheduled };
  }

  private async processSendJob(job: SendJobRow, config: NewsletterWorkerConfig): Promise<void> {
    const transport = this.deps.marketingTransport;
    if (!transport) {
      await this.store.completeSendJob?.(job.id, {
        status: 'failed',
        attemptNo: job.attemptNo + 1,
        lastError: 'email_unavailable',
        nextAttemptAt: new Date(Date.now() + 60_000).toISOString(),
      });
      return;
    }
    const campaign = await this.deps.store.getCampaign(job.campaignId);
    const sub = await this.deps.store.findSubscriber(job.email);
    if (!campaign || !sub || sub.status !== 'active' || (await this.deps.store.isSuppressed(job.email))) {
      await this.store.completeSendJob?.(job.id, { status: 'skipped', attemptNo: job.attemptNo + 1 });
      return;
    }
    const unsubRaw = mintActionToken();
    const now = new Date().toISOString();
    await this.deps.store.saveToken({
      tokenHash: hashToken(unsubRaw),
      email: sub.email,
      purpose: 'unsubscribe',
      expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
      consumedAt: null,
      createdAt: now,
    });
    const unsubUrl = `${this.deps.appPublicUrl}/newsletter/unsubscribe?token=${encodeURIComponent(unsubRaw)}`;
    const useAr = sub.source !== 'en' && sub.source !== 'home-en';
    const locale = useAr ? 'ar' : 'en';
    const result = await transport.send({
      to: sub.email,
      subject: useAr ? campaign.subjectAr : campaign.subjectEn,
      html: wrapNewsletterHtml(useAr ? campaign.htmlAr : campaign.htmlEn, { locale, brand: this.brand() }),
      text: wrapNewsletterText(useAr ? campaign.textAr : campaign.textEn, this.brand(), locale),
      category: 'marketing',
      listUnsubscribeUrl: unsubUrl,
      headers: { 'List-Unsubscribe': `<${unsubUrl}>` },
    });
    await this.deps.store.appendDelivery({
      id: newId('ndl'),
      campaignId: campaign.id,
      email: sub.email,
      status: result.ok ? 'sent' : 'failed',
      attemptNo: job.attemptNo + 1,
      errorCode: result.errorCode ?? null,
      idempotencyKey: job.idempotencyKey,
      createdAt: now,
      completedAt: now,
    });
    if (result.ok) {
      await this.store.completeSendJob?.(job.id, { status: 'sent', attemptNo: job.attemptNo + 1 });
      return;
    }
    const nextAttempt = job.attemptNo + 1;
    if (nextAttempt >= config.maxAttempts) {
      await this.store.completeSendJob?.(job.id, {
        status: 'dead',
        attemptNo: nextAttempt,
        lastError: result.errorCode || 'send_failed',
      });
      return;
    }
    const backoffMs = Math.min(3600_000, 30_000 * 2 ** nextAttempt);
    await this.store.completeSendJob?.(job.id, {
      status: 'pending',
      attemptNo: nextAttempt,
      lastError: result.errorCode || 'send_failed',
      nextAttemptAt: new Date(Date.now() + backoffMs).toISOString(),
    });
  }

  async ingestProviderWebhook(payload: Record<string, unknown>): Promise<'accepted' | 'duplicate' | 'ignored'> {
    const provider = String(payload.provider || 'mock').toLowerCase();
    if (provider !== 'mock') return 'ignored';
    const eventType = String(payload.eventType || payload.type || '').toLowerCase();
    const email = typeof payload.email === 'string' ? payload.email.toLowerCase() : undefined;
    const messageId = typeof payload.messageId === 'string' ? payload.messageId : undefined;
    const body = JSON.stringify(payload);
    const payloadHash = crypto.createHash('sha256').update(body).digest('hex');
    const unique = await this.store.recordWebhookDedup?.({
      id: newId('nwh'),
      provider,
      eventType,
      messageId,
      email,
      payloadHash,
      recordedAt: new Date().toISOString(),
    });
    if (!unique) return 'duplicate';
    if (email && (eventType === 'bounce' || eventType === 'complaint')) {
      await this.store.addSuppression?.(email, eventType);
      await this.deps.store.appendConsent({
        id: newId('nlc'),
        email,
        userId: null,
        action: eventType === 'bounce' ? 'bounce' : 'complaint',
        policyVersion: NEWSLETTER_POLICY_VERSION,
        source: 'webhook',
        recordedAt: new Date().toISOString(),
      });
    }
    return 'accepted';
  }

  exportSubscribersCsv(rows: NewsletterSubscriberRow[]): string {
    const header = 'email,status,source,subscribed_at,confirmed_at,consent_at,policy_version';
    const lines = rows.map((r) =>
      [r.email, r.status, r.source, r.subscribedAt, r.confirmedAt || '', r.consentAt, r.policyVersion]
        .map((cell) => {
          const s = String(cell ?? '');
          if (/^[=+\-@]/.test(s)) return `"'${s.replace(/"/g, '""')}"`;
          return `"${s.replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    return [header, ...lines].join('\n');
  }
}