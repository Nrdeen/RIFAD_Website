import fs from 'node:fs';
import path from 'node:path';
import type { InquiryRecord, InquiryStore, InquiryStatus } from './types';

function normalizeRecord(item: Record<string, unknown>): InquiryRecord {
  return {
    kind: item.kind === 'service_request' ? 'service_request' : 'contact',
    referenceId: String(item.referenceId || ''),
    userId: item.userId ? String(item.userId) : null,
    name: item.name ? String(item.name) : null,
    email: item.email ? String(item.email) : null,
    contact: item.contact ? String(item.contact) : null,
    category: item.category ? String(item.category) : item.topic ? String(item.topic) : null,
    topic: item.topic ? String(item.topic) : null,
    region: item.region ? String(item.region) : null,
    preferredReply: item.preferredReply ? String(item.preferredReply) : null,
    message: item.message ? String(item.message) : null,
    serviceType: item.serviceType ? String(item.serviceType) : null,
    phone: item.phone ? String(item.phone) : null,
    details: item.details ? String(item.details) : null,
    status:
      item.status === 'in_progress' || item.status === 'resolved' ? item.status : ('new' as InquiryStatus),
    adminNote: item.adminNote ? String(item.adminNote) : null,
    reviewedByName: item.reviewedByName ? String(item.reviewedByName) : null,
    reviewedAt: item.reviewedAt ? String(item.reviewedAt) : null,
    receivedAt: String(item.receivedAt || ''),
  };
}

export class JsonInquiryStore implements InquiryStore {
  readonly backend = 'json' as const;
  private readonly filePath: string;

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'inquiries.json');
  }

  private readRaw(): Record<string, unknown>[] {
    if (!fs.existsSync(this.filePath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeRaw(records: Record<string, unknown>[]): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmpPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(records.slice(-500), null, 2), 'utf8');
    fs.renameSync(tmpPath, this.filePath);
  }

  async listAll(): Promise<InquiryRecord[]> {
    return this.readRaw().map(normalizeRecord);
  }

  async append(record: Record<string, unknown>): Promise<void> {
    const existing = this.readRaw();
    existing.push(record);
    this.writeRaw(existing);
  }

  async updateByReferenceId(
    referenceId: string,
    patch: { status: InquiryStatus; adminNote: string | null; reviewedByName: string; reviewedAt: string }
  ): Promise<InquiryRecord | null> {
    const allRecords = this.readRaw();
    const idx = allRecords.findIndex((item) => String(item.referenceId || '') === referenceId);
    if (idx < 0) return null;
    const next = { ...allRecords[idx], ...patch };
    allRecords[idx] = next;
    this.writeRaw(allRecords);
    return normalizeRecord(next);
  }

  async findRecentDuplicateContact(params: {
    sender: string;
    message: string;
    withinMs: number;
    nowMs: number;
  }): Promise<boolean> {
    const sender = params.sender.toLowerCase();
    const message = params.message.trim();
    return this.readRaw().some((item) => {
      if (item.kind !== 'contact') return false;
      const itemSender = String(item.email || item.contact || '').toLowerCase();
      if (itemSender !== sender) return false;
      if (String(item.message || '').trim() !== message) return false;
      const receivedMs = Date.parse(String(item.receivedAt || ''));
      return Number.isFinite(receivedMs) && params.nowMs - receivedMs < params.withinMs;
    });
  }
}