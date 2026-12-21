import { and, eq, sql } from 'drizzle-orm';
import type { AppDatabase } from '../db/client';
import {
  newsletterActionTokens,
  newsletterCampaigns,
  newsletterConsentEvents,
  newsletterDeliveryAttempts,
  newsletterSubscribers,
  newsletterSuppressions,
  newsletterTemplates,
} from '../db/schema';
import type {
  ActionTokenRow,
  ConsentEventRow,
  DeliveryAttemptRow,
  NewsletterCampaignRow,
  NewsletterSubscriberRow,
  NewsletterTemplateRow,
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
    return (await this.listCampaigns()).find((x) => x.id === id) ?? null;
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
}