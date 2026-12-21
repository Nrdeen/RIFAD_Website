import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../../db/client';
import { adminAiConversationRecords } from '../../db/schema';

export interface AdminAiStoredMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

export interface AdminAiConversationSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
}

export interface AdminAiConversationDetail extends AdminAiConversationSummary {
  messages: AdminAiStoredMessage[];
}

interface StoredRecord extends AdminAiConversationDetail {
  ownerKey: string;
}

const MAX_CONVERSATIONS = 40;
const MAX_MESSAGES = 80;

export type AdminAiConversationPersistence = 'json' | 'postgres';

export class AdminAiConversationPersistenceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly cause?: unknown
  ) {
    super(message);
    this.name = 'AdminAiConversationPersistenceError';
  }
}

function sanitizeTitle(raw: unknown, fallback = 'محادثة إدارية'): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return fallback;
  return cleaned.slice(0, 80);
}

export class AdminAiConversationStore {
  private readonly filePath: string;
  private readonly persistence: AdminAiConversationPersistence;
  private readonly db?: AppDatabase;
  private readonly records = new Map<string, StoredRecord>();
  private pgWriteChain: Promise<void> = Promise.resolve();
  readonly ready: Promise<void>;

  constructor(
    dataDir: string,
    opts?: { db?: AppDatabase; persistence?: AdminAiConversationPersistence }
  ) {
    this.filePath = path.join(dataDir, 'admin-ai-conversations.json');
    this.persistence = opts?.persistence === 'postgres' ? 'postgres' : 'json';
    this.db = opts?.db;
    if (this.persistence === 'postgres' && !this.db) {
      throw new AdminAiConversationPersistenceError(
        'مساعد الإدارة يتطلب قاعدة بيانات Postgres لحفظ المحادثات.',
        'admin_ai_pg_not_configured'
      );
    }
    this.ready = this.loadInitial();
  }

  private async loadInitial(): Promise<void> {
    if (this.persistence === 'postgres' && this.db) {
      try {
        const rows = await this.db.select().from(adminAiConversationRecords);
        for (const row of rows) {
          const rec = row.record as StoredRecord;
          if (rec && typeof rec.id === 'string' && typeof rec.ownerKey === 'string') {
            this.records.set(rec.id, rec);
          }
        }
      } catch (err) {
        throw new AdminAiConversationPersistenceError(
          'تعذر تحميل محادثات الإدارة من Postgres.',
          'admin_ai_pg_load_failed',
          err
        );
      }
      return;
    }
    if (!fs.existsSync(this.filePath)) return;
    try {
      const parsed = JSON.parse(fs.readFileSync(this.filePath, 'utf8'));
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && typeof item.id === 'string' && typeof item.ownerKey === 'string') {
            this.records.set(item.id, item as StoredRecord);
          }
        }
      }
    } catch {
      // fresh start on corrupt json dev file
    }
  }

  async flush(): Promise<void> {
    await this.pgWriteChain;
  }

  private persistRecord(rec: StoredRecord) {
    if (this.persistence === 'postgres' && this.db) {
      this.pgWriteChain = this.pgWriteChain.then(() => this.persistPostgres(rec));
      return;
    }
    this.persistJsonFile();
  }

  private async persistPostgres(rec: StoredRecord): Promise<void> {
    if (!this.db) {
      throw new AdminAiConversationPersistenceError(
        'Postgres غير مهيأ.',
        'admin_ai_pg_not_configured'
      );
    }
    try {
      const createdAt = new Date(rec.createdAt);
      const updatedAt = new Date(rec.updatedAt);
      await this.db
        .insert(adminAiConversationRecords)
        .values({
          id: rec.id,
          ownerKey: rec.ownerKey,
          record: rec,
          createdAt,
          updatedAt,
        })
        .onConflictDoUpdate({
          target: adminAiConversationRecords.id,
          set: { record: rec, updatedAt },
        });
    } catch (err) {
      throw new AdminAiConversationPersistenceError(
        'فشل حفظ محادثة الإدارة في Postgres.',
        'admin_ai_pg_write_failed',
        err
      );
    }
  }

  private persistJsonFile() {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    const payload = JSON.stringify([...this.records.values()], null, 2);
    fs.writeFileSync(tmp, payload, 'utf8');
    try {
      fs.renameSync(tmp, this.filePath);
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: string }).code) : '';
      if (code === 'EPERM' || code === 'EACCES') {
        fs.writeFileSync(this.filePath, payload, 'utf8');
        try {
          fs.unlinkSync(tmp);
        } catch {
          // ignore
        }
      } else {
        throw err;
      }
    }
  }

  private async deletePostgres(id: string) {
    if (!this.db) throw new AdminAiConversationPersistenceError('Postgres غير مهيأ.', 'admin_ai_pg_not_configured');
    try {
      await this.db.delete(adminAiConversationRecords).where(eq(adminAiConversationRecords.id, id));
    } catch (err) {
      throw new AdminAiConversationPersistenceError('فشل حذف محادثة الإدارة.', 'admin_ai_pg_delete_failed', err);
    }
  }

  private prune(ownerKey: string) {
    const owned = [...this.records.values()].filter((r) => r.ownerKey === ownerKey);
    if (owned.length <= MAX_CONVERSATIONS) return;
    owned.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
    for (const old of owned.slice(0, owned.length - MAX_CONVERSATIONS)) {
      this.records.delete(old.id);
      if (this.persistence === 'postgres') void this.deletePostgres(old.id);
    }
  }

  list(ownerKey: string): AdminAiConversationSummary[] {
    return [...this.records.values()]
      .filter((r) => r.ownerKey === ownerKey)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map((r) => ({
        id: r.id,
        title: r.title,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        messageCount: r.messages.length,
      }));
  }

  get(ownerKey: string, conversationId: string): AdminAiConversationDetail | null {
    const rec = this.records.get(String(conversationId || '').trim());
    if (!rec || rec.ownerKey !== ownerKey) return null;
    return {
      id: rec.id,
      title: rec.title,
      createdAt: rec.createdAt,
      updatedAt: rec.updatedAt,
      messageCount: rec.messages.length,
      messages: rec.messages,
    };
  }

  create(ownerKey: string, title?: unknown): AdminAiConversationDetail {
    const now = new Date().toISOString();
    const rec: StoredRecord = {
      id: `admconv_${crypto.randomUUID().replace(/-/g, '')}`,
      ownerKey,
      title: sanitizeTitle(title),
      createdAt: now,
      updatedAt: now,
      messageCount: 0,
      messages: [],
    };
    this.records.set(rec.id, rec);
    this.prune(ownerKey);
    this.persistRecord(rec);
    return this.get(ownerKey, rec.id)!;
  }

  delete(ownerKey: string, conversationId: string): boolean {
    const id = String(conversationId || '').trim();
    const rec = this.records.get(id);
    if (!rec || rec.ownerKey !== ownerKey) return false;
    this.records.delete(id);
    if (this.persistence === 'postgres') {
      void this.deletePostgres(id);
    } else {
      this.persistJsonFile();
    }
    return true;
  }

  appendTurn(params: {
    ownerKey: string;
    conversationId?: string | null;
    userText: string;
    assistantText: string;
  }): { conversationId: string; messages: AdminAiStoredMessage[] } {
    const now = new Date().toISOString();
    let rec: StoredRecord | undefined;
    const convId = typeof params.conversationId === 'string' ? params.conversationId.trim() : '';
    if (convId) {
      const found = this.records.get(convId);
      if (found && found.ownerKey === params.ownerKey) rec = found;
    }
    if (!rec) {
      const created = this.create(params.ownerKey, params.userText.slice(0, 48));
      rec = this.records.get(created.id)!;
    }
    if (rec.messages.length === 0 && rec.title === 'محادثة إدارية') {
      rec.title = sanitizeTitle(params.userText.slice(0, 48), rec.title);
    }
    const userMsg: AdminAiStoredMessage = {
      id: `msg_${crypto.randomUUID().replace(/-/g, '')}`,
      role: 'user',
      content: params.userText,
      createdAt: now,
    };
    const assistantMsg: AdminAiStoredMessage = {
      id: `msg_${crypto.randomUUID().replace(/-/g, '')}`,
      role: 'assistant',
      content: params.assistantText,
      createdAt: new Date().toISOString(),
    };
    rec.messages = [...rec.messages, userMsg, assistantMsg].slice(-MAX_MESSAGES);
    rec.messageCount = rec.messages.length;
    rec.updatedAt = assistantMsg.createdAt;
    this.records.set(rec.id, rec);
    this.prune(params.ownerKey);
    this.persistRecord(rec);
    return { conversationId: rec.id, messages: rec.messages };
  }
}