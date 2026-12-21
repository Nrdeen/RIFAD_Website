import { and, desc, eq, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import type { AppDatabase } from '../db/client';
import {
  newsletterActionTokens,
  newsletterCampaigns,
  newsletterConsentEvents,
  newsletterDeliveryAttempts,
  newsletterSubscribers,
  newsletterSendJobs,
  newsletterSuppressions,
  newsletterTemplates,
  newsletterWebhookEvents,
} from '../db/schema';
import type {
  ActionTokenRow,
  ConsentEventRow,
  DeliveryAttemptRow,
  NewsletterCampaignRow,
  NewsletterSubscriberRow,
  NewsletterTemplateRow,
  SendJobRow,
  SendJobStatus,
  SubscriberStatus,
} from './types';

function toIso(d: Date | null | undefined): string | null {
  return d ? d.toISOString() : null;
}

export class PgNewsletterCampaignStore {
  readonly backend = 'postgres' as const;

  constructor(private readonly db: AppDatabase) {}

  private mapSub(row: typeof newsletterSubscribers.$inferSelect): NewsletterSubscriberRow {
    return {
      email: row.email,
      userId: row.userId ?? null,
      source: row.source,
      status: row.status as SubscriberStatus,
      subscribedAt: row.subscribedAt.toISOString(),
      consentAt: row.consentAt?.toISOString() || row.subscribedAt.toISOString(),
      policyVersion: row.policyVersion || 'legacy-v1',
      confirmedAt: toIso(row.confirmedAt),
      unsubscribedAt: toIso(row.unsubscribedAt),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async listSubscribers(): Promise<NewsletterSubscriberRow[]> {
    const rows = await this.db.select().from(newsletterSubscribers);
    return rows.map((r) => this.mapSub(r));
  }

  async findSubscriber(email: string): Promise<NewsletterSubscriberRow | null> {
    const e = email.toLowerCase();
    const rows = await this.db.select().from(newsletterSubscribers).where(eq(newsletterSubscribers.email, e)).limit(1);
    return rows[0] ? this.mapSub(rows[0]) : null;
  }

  async upsertSubscriber(row: NewsletterSubscriberRow): Promise<void> {
    await this.db
      .insert(newsletterSubscribers)
      .values({
        email: row.email,
        userId: row.userId,
        source: row.source,
        status: row.status,
        subscribedAt: new Date(row.subscribedAt),
        consentAt: new Date(row.consentAt),
        policyVersion: row.policyVersion,
        confirmedAt: row.confirmedAt ? new Date(row.confirmedAt) : null,
        unsubscribedAt: row.unsubscribedAt ? new Date(row.unsubscribedAt) : null,
        updatedAt: new Date(row.updatedAt),
      })
      .onConflictDoUpdate({
        target: newsletterSubscribers.email,
        set: {
          userId: row.userId,
          source: row.source,
          status: row.status,
          consentAt: new Date(row.consentAt),
          policyVersion: row.policyVersion,
          confirmedAt: row.confirmedAt ? new Date(row.confirmedAt) : null,
          unsubscribedAt: row.unsubscribedAt ? new Date(row.unsubscribedAt) : null,
          updatedAt: new Date(row.updatedAt),
        },
      });
  }

  async appendConsent(event: ConsentEventRow): Promise<void> {
    await this.db.insert(newsletterConsentEvents).values({
      id: event.id,
      email: event.email,
      userId: event.userId,
      action: event.action,
      policyVersion: event.policyVersion,
      source: event.source,
      recordedAt: new Date(event.recordedAt),
    });
  }

  async saveToken(row: ActionTokenRow): Promise<void> {
    await this.db.delete(newsletterActionTokens).where(
      and(eq(newsletterActionTokens.email, row.email), eq(newsletterActionTokens.purpose, row.purpose))
    );
    await this.db.insert(newsletterActionTokens).values({
      tokenHash: row.tokenHash,
      email: row.email,
      purpose: row.purpose,
      expiresAt: new Date(row.expiresAt),
      consumedAt: row.consumedAt ? new Date(row.consumedAt) : null,
      createdAt: new Date(row.createdAt),
    });
  }

  async peekToken(tokenHash: string, purpose: ActionTokenRow['purpose']): Promise<ActionTokenRow | null> {
    const rows = await this.db
      .select()
      .from(newsletterActionTokens)
      .where(and(eq(newsletterActionTokens.tokenHash, tokenHash), eq(newsletterActionTokens.purpose, purpose)))
      .limit(1);
    const row = rows[0];
    if (!row || row.consumedAt || row.expiresAt.getTime() <= Date.now()) return null;
    return {
      tokenHash: row.tokenHash,
      email: row.email,
      purpose: row.purpose as ActionTokenRow['purpose'],
      expiresAt: row.expiresAt.toISOString(),
      consumedAt: null,
      createdAt: row.createdAt.toISOString(),
    };
  }

  async consumeToken(tokenHash: string, purpose: ActionTokenRow['purpose']): Promise<ActionTokenRow | null> {
    const rows = await this.db
      .select()
      .from(newsletterActionTokens)
      .where(and(eq(newsletterActionTokens.tokenHash, tokenHash), eq(newsletterActionTokens.purpose, purpose)))
      .limit(1);
    const row = rows[0];
    if (!row || row.consumedAt || row.expiresAt.getTime() <= Date.now()) return null;
    const consumedAt = new Date();
    await this.db
      .update(newsletterActionTokens)
      .set({ consumedAt })
      .where(eq(newsletterActionTokens.tokenHash, tokenHash));
    return {
      tokenHash: row.tokenHash,
      email: row.email,
      purpose: row.purpose as ActionTokenRow['purpose'],
      expiresAt: row.expiresAt.toISOString(),
      consumedAt: consumedAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    };
  }

  async isSuppressed(email: string): Promise<boolean> {
    const e = email.toLowerCase();
    const sup = await this.db.select().from(newsletterSuppressions).where(eq(newsletterSuppressions.email, e)).limit(1);
    if (sup.length > 0) return true;
    const sub = await this.findSubscriber(e);
    return sub?.status === 'suppressed';
  }

  async listCampaigns(): Promise<NewsletterCampaignRow[]> {
    const rows = await this.db.select().from(newsletterCampaigns);
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status as NewsletterCampaignRow['status'],
      templateId: c.templateId,
      subjectAr: c.subjectAr,
      subjectEn: c.subjectEn,
      htmlAr: c.htmlAr,
      htmlEn: c.htmlEn,
      textAr: c.textAr,
      textEn: c.textEn,
      recipientFilter: (c.recipientFilter || {}) as NewsletterCampaignRow['recipientFilter'],
      scheduledAt: toIso(c.scheduledAt),
      sendConfirmedAt: toIso(c.sendConfirmedAt),
      sendConfirmedBy: c.sendConfirmedBy,
      sendConfirmedVersion: c.sendConfirmedVersion,
      createdBy: c.createdBy,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      sentAt: toIso(c.sentAt),
    }));
  }

  async getCampaign(id: string): Promise<NewsletterCampaignRow | null> {
    const rows = await this.db.select().from(newsletterCampaigns).where(eq(newsletterCampaigns.id, id)).limit(1);
    const c = rows[0];
    if (!c) return null;
    return {
      id: c.id,
      name: c.name,
      status: c.status as NewsletterCampaignRow['status'],
      templateId: c.templateId,
      subjectAr: c.subjectAr,
      subjectEn: c.subjectEn,
      htmlAr: c.htmlAr,
      htmlEn: c.htmlEn,
      textAr: c.textAr,
      textEn: c.textEn,
      recipientFilter: (c.recipientFilter || {}) as NewsletterCampaignRow['recipientFilter'],
      scheduledAt: toIso(c.scheduledAt),
      sendConfirmedAt: toIso(c.sendConfirmedAt),
      sendConfirmedBy: c.sendConfirmedBy,
      sendConfirmedVersion: c.sendConfirmedVersion,
      createdBy: c.createdBy,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      sentAt: toIso(c.sentAt),
    };
  }

  async saveCampaign(row: NewsletterCampaignRow): Promise<void> {
    await this.db
      .insert(newsletterCampaigns)
      .values({
        id: row.id,
        name: row.name,
        status: row.status,
        templateId: row.templateId,
        subjectAr: row.subjectAr,
        subjectEn: row.subjectEn,
        htmlAr: row.htmlAr,
        htmlEn: row.htmlEn,
        textAr: row.textAr,
        textEn: row.textEn,
        recipientFilter: row.recipientFilter,
        scheduledAt: row.scheduledAt ? new Date(row.scheduledAt) : null,
        sendConfirmedAt: row.sendConfirmedAt ? new Date(row.sendConfirmedAt) : null,
        sendConfirmedBy: row.sendConfirmedBy,
        sendConfirmedVersion: row.sendConfirmedVersion,
        createdBy: row.createdBy,
        createdAt: new Date(row.createdAt),
        updatedAt: new Date(row.updatedAt),
        sentAt: row.sentAt ? new Date(row.sentAt) : null,
      })
      .onConflictDoUpdate({
        target: newsletterCampaigns.id,
        set: {
          name: row.name,
          status: row.status,
          templateId: row.templateId,
          subjectAr: row.subjectAr,
          subjectEn: row.subjectEn,
          htmlAr: row.htmlAr,
          htmlEn: row.htmlEn,
          textAr: row.textAr,
          textEn: row.textEn,
          recipientFilter: row.recipientFilter,
          scheduledAt: row.scheduledAt ? new Date(row.scheduledAt) : null,
          sendConfirmedAt: row.sendConfirmedAt ? new Date(row.sendConfirmedAt) : null,
          sendConfirmedBy: row.sendConfirmedBy,
          sendConfirmedVersion: row.sendConfirmedVersion,
          updatedAt: new Date(row.updatedAt),
          sentAt: row.sentAt ? new Date(row.sentAt) : null,
        },
      });
  }

  async appendDelivery(row: DeliveryAttemptRow): Promise<void> {
    await this.db
      .insert(newsletterDeliveryAttempts)
      .values({
        id: row.id,
        campaignId: row.campaignId,
        email: row.email,
        status: row.status,
        attemptNo: row.attemptNo,
        errorCode: row.errorCode,
        idempotencyKey: row.idempotencyKey,
        createdAt: new Date(row.createdAt),
        completedAt: row.completedAt ? new Date(row.completedAt) : null,
      })
      .onConflictDoNothing();
  }

  async listRecentDeliveries(limit = 100): Promise<DeliveryAttemptRow[]> {
    const rows = await this.db
      .select()
      .from(newsletterDeliveryAttempts)
      .orderBy(desc(newsletterDeliveryAttempts.createdAt))
      .limit(limit);
    return rows.map((d) => ({
      id: d.id,
      campaignId: d.campaignId,
      email: d.email,
      status: d.status as DeliveryAttemptRow['status'],
      attemptNo: d.attemptNo,
      errorCode: d.errorCode,
      idempotencyKey: d.idempotencyKey,
      createdAt: d.createdAt.toISOString(),
      completedAt: toIso(d.completedAt),
    }));
  }

  async listDeliveries(campaignId: string): Promise<DeliveryAttemptRow[]> {
    const rows = await this.db
      .select()
      .from(newsletterDeliveryAttempts)
      .where(eq(newsletterDeliveryAttempts.campaignId, campaignId));
    return rows.map((d) => ({
      id: d.id,
      campaignId: d.campaignId,
      email: d.email,
      status: d.status as DeliveryAttemptRow['status'],
      attemptNo: d.attemptNo,
      errorCode: d.errorCode,
      idempotencyKey: d.idempotencyKey,
      createdAt: d.createdAt.toISOString(),
      completedAt: toIso(d.completedAt),
    }));
  }

  async listTemplates(): Promise<NewsletterTemplateRow[]> {
    const rows = await this.db.select().from(newsletterTemplates);
    return rows.map((t) => ({
      id: t.id,
      name: t.name,
      locale: t.locale,
      subject: t.subject,
      htmlBody: t.htmlBody,
      textBody: t.textBody,
      direction: t.direction as 'rtl' | 'ltr',
      updatedAt: t.updatedAt.toISOString(),
      createdAt: t.createdAt.toISOString(),
    }));
  }

  async saveTemplate(row: NewsletterTemplateRow): Promise<void> {
    await this.db.insert(newsletterTemplates).values({
      id: row.id,
      name: row.name,
      locale: row.locale,
      subject: row.subject,
      htmlBody: row.htmlBody,
      textBody: row.textBody,
      direction: row.direction,
      updatedAt: new Date(row.updatedAt),
      createdAt: new Date(row.createdAt),
    }).onConflictDoUpdate({
      target: newsletterTemplates.id,
      set: {
        name: row.name,
        subject: row.subject,
        htmlBody: row.htmlBody,
        textBody: row.textBody,
        direction: row.direction,
        updatedAt: new Date(row.updatedAt),
      },
    });
  }

  async countByStatus(): Promise<Record<SubscriberStatus, number>> {
    const rows = await this.db
      .select({ status: newsletterSubscribers.status, c: sql<number>`count(*)::int` })
      .from(newsletterSubscribers)
      .groupBy(newsletterSubscribers.status);
    const counts: Record<SubscriberStatus, number> = {
      pending: 0,
      active: 0,
      unsubscribed: 0,
      bounced: 0,
      suppressed: 0,
    };
    for (const r of rows) {
      const s = r.status as SubscriberStatus;
      if (s in counts) counts[s] = Number(r.c) || 0;
    }
    return counts;
  }

  async countCampaignsByStatus(): Promise<Record<string, number>> {
    const rows = await this.db
      .select({ status: newsletterCampaigns.status, c: sql<number>`count(*)::int` })
      .from(newsletterCampaigns)
      .groupBy(newsletterCampaigns.status);
    const out: Record<string, number> = {};
    for (const r of rows) out[r.status] = Number(r.c) || 0;
    return out;
  }

  async listSubscribersPaged(filter: {
    status?: SubscriberStatus | 'all';
    q?: string;
    limit: number;
    offset: number;
  }): Promise<{ rows: NewsletterSubscriberRow[]; totalCount: number }> {
    const conditions = [];
    if (filter.status && filter.status !== 'all') {
      conditions.push(eq(newsletterSubscribers.status, filter.status));
    }
    if (filter.q) {
      const pattern = `%${filter.q.replace(/%/g, '\\%')}%`;
      conditions.push(
        or(ilike(newsletterSubscribers.email, pattern), ilike(newsletterSubscribers.source, pattern))
      );
    }
    const where = conditions.length ? and(...conditions) : undefined;
    const totalRows = await this.db
      .select({ c: sql<number>`count(*)::int` })
      .from(newsletterSubscribers)
      .where(where);
    const totalCount = Number(totalRows[0]?.c) || 0;
    const rows = await this.db
      .select()
      .from(newsletterSubscribers)
      .where(where)
      .orderBy(desc(newsletterSubscribers.updatedAt))
      .limit(filter.limit)
      .offset(filter.offset);
    return { rows: rows.map((r) => this.mapSub(r)), totalCount };
  }

  async listConsentForEmail(email: string, limit = 50): Promise<ConsentEventRow[]> {
    const rows = await this.db
      .select()
      .from(newsletterConsentEvents)
      .where(eq(newsletterConsentEvents.email, email.toLowerCase()))
      .orderBy(desc(newsletterConsentEvents.recordedAt))
      .limit(limit);
    return rows.map((e) => ({
      id: e.id,
      email: e.email,
      userId: e.userId,
      action: e.action,
      policyVersion: e.policyVersion,
      source: e.source,
      recordedAt: e.recordedAt.toISOString(),
    }));
  }

  async addSuppression(email: string, reason: string): Promise<void> {
    const e = email.toLowerCase();
    await this.db
      .insert(newsletterSuppressions)
      .values({ email: e, reason, recordedAt: new Date() })
      .onConflictDoUpdate({ target: newsletterSuppressions.email, set: { reason, recordedAt: new Date() } });
    const sub = await this.findSubscriber(e);
    if (sub) {
      await this.upsertSubscriber({
        ...sub,
        status: 'suppressed',
        updatedAt: new Date().toISOString(),
      });
    }
  }

  async deliveryStatsForCampaign(campaignId: string): Promise<Record<string, number>> {
    const rows = await this.db
      .select({ status: newsletterDeliveryAttempts.status, c: sql<number>`count(*)::int` })
      .from(newsletterDeliveryAttempts)
      .where(eq(newsletterDeliveryAttempts.campaignId, campaignId))
      .groupBy(newsletterDeliveryAttempts.status);
    const out: Record<string, number> = {};
    for (const r of rows) out[r.status] = Number(r.c) || 0;
    return out;
  }

  async listDueScheduledCampaigns(nowIso: string): Promise<NewsletterCampaignRow[]> {
    const now = new Date(nowIso);
    const rows = await this.db
      .select()
      .from(newsletterCampaigns)
      .where(
        and(eq(newsletterCampaigns.status, 'scheduled'), lte(newsletterCampaigns.scheduledAt, now))
      );
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status as NewsletterCampaignRow['status'],
      templateId: c.templateId,
      subjectAr: c.subjectAr,
      subjectEn: c.subjectEn,
      htmlAr: c.htmlAr,
      htmlEn: c.htmlEn,
      textAr: c.textAr,
      textEn: c.textEn,
      recipientFilter: (c.recipientFilter || {}) as NewsletterCampaignRow['recipientFilter'],
      scheduledAt: toIso(c.scheduledAt),
      sendConfirmedAt: toIso(c.sendConfirmedAt),
      sendConfirmedBy: c.sendConfirmedBy,
      sendConfirmedVersion: c.sendConfirmedVersion,
      createdBy: c.createdBy,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
      sentAt: toIso(c.sentAt),
    }));
  }

  private mapJob(row: typeof newsletterSendJobs.$inferSelect): SendJobRow {
    return {
      id: row.id,
      campaignId: row.campaignId,
      email: row.email,
      status: row.status as SendJobStatus,
      attemptNo: row.attemptNo,
      nextAttemptAt: row.nextAttemptAt.toISOString(),
      claimedAt: toIso(row.claimedAt),
      claimedBy: row.claimedBy,
      idempotencyKey: row.idempotencyKey,
      lastError: row.lastError,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async enqueueSendJobs(jobs: SendJobRow[]): Promise<void> {
    if (jobs.length === 0) return;
    await this.db
      .insert(newsletterSendJobs)
      .values(
        jobs.map((j) => ({
          id: j.id,
          campaignId: j.campaignId,
          email: j.email,
          status: j.status,
          attemptNo: j.attemptNo,
          nextAttemptAt: new Date(j.nextAttemptAt),
          claimedAt: j.claimedAt ? new Date(j.claimedAt) : null,
          claimedBy: j.claimedBy,
          idempotencyKey: j.idempotencyKey,
          lastError: j.lastError,
          createdAt: new Date(j.createdAt),
          updatedAt: new Date(j.updatedAt),
        }))
      )
      .onConflictDoNothing();
  }

  async claimSendJobs(workerId: string, limit: number, nowIso: string): Promise<SendJobRow[]> {
    const now = new Date(nowIso);
    const pending = await this.db
      .select()
      .from(newsletterSendJobs)
      .where(and(eq(newsletterSendJobs.status, 'pending'), lte(newsletterSendJobs.nextAttemptAt, now)))
      .orderBy(newsletterSendJobs.nextAttemptAt)
      .limit(limit);
    const claimed: SendJobRow[] = [];
    for (const row of pending) {
      const updated = await this.db
        .update(newsletterSendJobs)
        .set({
          status: 'claimed',
          claimedAt: now,
          claimedBy: workerId,
          updatedAt: now,
        })
        .where(and(eq(newsletterSendJobs.id, row.id), eq(newsletterSendJobs.status, 'pending')))
        .returning();
      if (updated[0]) claimed.push(this.mapJob(updated[0]));
    }
    return claimed;
  }

  async completeSendJob(
    id: string,
    patch: Partial<Pick<SendJobRow, 'status' | 'attemptNo' | 'nextAttemptAt' | 'lastError'>>
  ): Promise<void> {
    const now = new Date();
    const set: Record<string, unknown> = {
      claimedAt: null,
      claimedBy: null,
      updatedAt: now,
    };
    if (patch.status) set.status = patch.status;
    if (patch.attemptNo !== undefined) set.attemptNo = patch.attemptNo;
    if (patch.nextAttemptAt) set.nextAttemptAt = new Date(patch.nextAttemptAt);
    if (patch.lastError !== undefined) set.lastError = patch.lastError;
    await this.db.update(newsletterSendJobs).set(set).where(eq(newsletterSendJobs.id, id));
  }

  async releaseStaleClaims(staleBeforeIso: string): Promise<number> {
    const staleBefore = new Date(staleBeforeIso);
    const rows = await this.db
      .update(newsletterSendJobs)
      .set({ status: 'pending', claimedAt: null, claimedBy: null, updatedAt: new Date() })
      .where(and(eq(newsletterSendJobs.status, 'claimed'), lte(newsletterSendJobs.claimedAt, staleBefore)))
      .returning({ id: newsletterSendJobs.id });
    return rows.length;
  }

  async cancelPendingJobsForCampaign(campaignId: string): Promise<number> {
    const rows = await this.db
      .update(newsletterSendJobs)
      .set({ status: 'cancelled', updatedAt: new Date() })
      .where(
        and(
          eq(newsletterSendJobs.campaignId, campaignId),
          inArray(newsletterSendJobs.status, ['pending', 'claimed'])
        )
      )
      .returning({ id: newsletterSendJobs.id });
    return rows.length;
  }

  async countPendingJobs(campaignId: string): Promise<number> {
    const rows = await this.db
      .select({ c: sql<number>`count(*)::int` })
      .from(newsletterSendJobs)
      .where(
        and(eq(newsletterSendJobs.campaignId, campaignId), inArray(newsletterSendJobs.status, ['pending', 'claimed']))
      );
    return Number(rows[0]?.c) || 0;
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
    const inserted = await this.db
      .insert(newsletterWebhookEvents)
      .values({
        id: input.id,
        provider: input.provider,
        eventType: input.eventType,
        messageId: input.messageId ?? null,
        email: input.email?.toLowerCase() ?? null,
        payloadHash: input.payloadHash,
        recordedAt: new Date(input.recordedAt),
      })
      .onConflictDoNothing()
      .returning({ id: newsletterWebhookEvents.id });
    return inserted.length > 0;
  }
}