import crypto from 'node:crypto';
import type { EmailTransport } from './emailTransport';
import type { NewsletterCampaignStore } from './factory';
import { hashToken, mintActionToken } from './tokens';
import {
  NEWSLETTER_POLICY_VERSION,
  type NewsletterCampaignRow,
  type NewsletterSubscriberRow,
  type PublicSubscribeInput,
  type PublicSubscribeResult,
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
}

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

  get policyVersion(): string {
    return NEWSLETTER_POLICY_VERSION;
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
    const campaigns = await this.deps.store.listCampaigns();
    return {
      subscribers: counts,
      campaigns: {
        draft: campaigns.filter((c) => c.status === 'draft').length,
        scheduled: campaigns.filter((c) => c.status === 'scheduled').length,
        sent: campaigns.filter((c) => c.status === 'sent').length,
      },
    };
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
  ): Promise<{ sent: number; failed: number; skipped: number }> {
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
    campaign.status = 'sending';
    campaign.sendConfirmedAt = now;
    campaign.sendConfirmedBy = actorId;
    campaign.sendConfirmedVersion = confirm.version;
    campaign.updatedAt = now;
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
      const subject = useAr ? campaign.subjectAr : campaign.subjectEn;
      const html = useAr ? campaign.htmlAr : campaign.htmlEn;
      const text = useAr ? campaign.textAr : campaign.textEn;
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