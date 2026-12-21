import { desc, eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/client';
import { contactInquiries } from '../db/schema';
import type { InquiryRecord, InquiryStatus, InquiryStore } from './types';

function rowToRecord(row: typeof contactInquiries.$inferSelect): InquiryRecord {
  return {
    kind: row.kind === 'service_request' ? 'service_request' : 'contact',
    referenceId: row.referenceId,
    userId: row.userId,
    name: row.name,
    email: row.email,
    contact: row.contact,
    category: row.category,
    topic: row.topic,
    region: row.region,
    preferredReply: row.preferredReply,
    message: row.message,
    serviceType: row.serviceType,
    phone: row.phone,
    details: row.details,
    status:
      row.status === 'in_progress' || row.status === 'resolved' ? row.status : ('new' as InquiryStatus),
    adminNote: row.adminNote,
    reviewedByName: row.reviewedByName,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    receivedAt: row.receivedAt.toISOString(),
  };
}

function recordToInsert(record: Record<string, unknown>) {
  const receivedAtRaw = record.receivedAt;
  const receivedAt =
    typeof receivedAtRaw === 'string' && receivedAtRaw
      ? new Date(receivedAtRaw)
      : new Date();
  const status =
    record.status === 'in_progress' || record.status === 'resolved' ? record.status : 'new';
  return {
    referenceId: String(record.referenceId || ''),
    kind: record.kind === 'service_request' ? 'service_request' : 'contact',
    userId: record.userId ? String(record.userId) : null,
    name: record.name ? String(record.name) : null,
    email: record.email ? String(record.email) : null,
    contact: record.contact ? String(record.contact) : null,
    category: record.category ? String(record.category) : null,
    topic: record.topic ? String(record.topic) : null,
    region: record.region ? String(record.region) : null,
    preferredReply: record.preferredReply ? String(record.preferredReply) : null,
    message: record.message ? String(record.message) : null,
    serviceType: record.serviceType ? String(record.serviceType) : null,
    phone: record.phone ? String(record.phone) : null,
    details: record.details ? String(record.details) : null,
    status,
    adminNote: record.adminNote ? String(record.adminNote) : null,
    reviewedByName: record.reviewedByName ? String(record.reviewedByName) : null,
    reviewedAt:
      record.reviewedAt && String(record.reviewedAt)
        ? new Date(String(record.reviewedAt))
        : null,
    receivedAt,
    payload: record,
  };
}

export class PostgresInquiryStore implements InquiryStore {
  readonly backend = 'postgres' as const;

  constructor(private readonly db: AppDatabase) {}

  async listAll(): Promise<InquiryRecord[]> {
    const rows = await this.db
      .select()
      .from(contactInquiries)
      .orderBy(desc(contactInquiries.receivedAt));
    return rows.map(rowToRecord);
  }

  async append(record: Record<string, unknown>): Promise<void> {
    const row = recordToInsert(record);
    if (!row.referenceId) throw new Error('referenceId required');
    await this.db
      .insert(contactInquiries)
      .values(row)
      .onConflictDoUpdate({
        target: contactInquiries.referenceId,
        set: { payload: row.payload, receivedAt: row.receivedAt },
      });
  }

  async updateByReferenceId(
    referenceId: string,
    patch: { status: InquiryStatus; adminNote: string | null; reviewedByName: string; reviewedAt: string }
  ): Promise<InquiryRecord | null> {
    const updated = await this.db
      .update(contactInquiries)
      .set({
        status: patch.status,
        adminNote: patch.adminNote,
        reviewedByName: patch.reviewedByName,
        reviewedAt: new Date(patch.reviewedAt),
      })
      .where(eq(contactInquiries.referenceId, referenceId))
      .returning();
    const row = updated[0];
    return row ? rowToRecord(row) : null;
  }

  async findRecentDuplicateContact(params: {
    sender: string;
    message: string;
    withinMs: number;
    nowMs: number;
  }): Promise<boolean> {
    const rows = await this.db
      .select()
      .from(contactInquiries)
      .where(eq(contactInquiries.kind, 'contact'))
      .orderBy(desc(contactInquiries.receivedAt))
      .limit(40);
    const sender = params.sender.toLowerCase();
    const message = params.message.trim();
    return rows.some((row) => {
      const itemSender = String(row.email || row.contact || '').toLowerCase();
      if (itemSender !== sender) return false;
      if (String(row.message || '').trim() !== message) return false;
      return params.nowMs - row.receivedAt.getTime() < params.withinMs;
    });
  }
}