import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db/client';
import type { StaffRole } from './rbac';
import { PgAdminEnterpriseStore } from './pgEnterpriseStore';

export interface StaffAssignment {
  userId: string;
  staffRole: StaffRole;
  status: 'active' | 'suspended';
  ownerProtected: boolean;
  mustChangePassword: boolean;
  mfaEnabled: boolean;
  invitedAt?: string;
  updatedAt: string;
}

export interface MfaSecretRecord {
  userId: string;
  secretHash: string;
  enabledAt?: string;
  lastTotpStep?: number;
}

export interface RecoveryCodeRecord {
  id: string;
  userId: string;
  codeHash: string;
  usedAt?: string;
}

export interface SecurityAuditEvent {
  id: string;
  actorUserId?: string;
  eventType: string;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface AdminEnterpriseSnapshot {
  staff: StaffAssignment[];
  mfaSecrets: MfaSecretRecord[];
  recoveryCodes: RecoveryCodeRecord[];
  audit: SecurityAuditEvent[];
}

export interface AdminEnterpriseStore {
  getStaff(userId: string): Promise<StaffAssignment | undefined>;
  listStaff(): Promise<StaffAssignment[]>;
  upsertStaff(row: StaffAssignment): Promise<void>;
  countByRole(role: StaffRole, status?: StaffAssignment['status']): Promise<number>;
  appendAudit(event: Omit<SecurityAuditEvent, 'id' | 'createdAt'>): Promise<SecurityAuditEvent>;
  listAudit(limit?: number): Promise<SecurityAuditEvent[]>;
  getMfa(userId: string): Promise<MfaSecretRecord | undefined>;
  saveMfa(row: MfaSecretRecord): Promise<void>;
  listRecoveryCodes(userId: string): Promise<RecoveryCodeRecord[]>;
  replaceRecoveryCodes(userId: string, codes: RecoveryCodeRecord[]): Promise<void>;
}

export interface CreateAdminEnterpriseStoreOpts {
  dataDir: string;
  db?: AppDatabase;
  storageBackend: 'json' | 'postgres';
  isProd: boolean;
}

type JsonFile = AdminEnterpriseSnapshot;

export class JsonAdminEnterpriseStore implements AdminEnterpriseStore {
  private readonly filePath: string;

  constructor(dataDir: string) {
    this.filePath = path.join(dataDir, 'admin-enterprise-security.json');
  }

  private load(): JsonFile {
    if (!fs.existsSync(this.filePath)) {
      return { staff: [], mfaSecrets: [], recoveryCodes: [], audit: [] };
    }
    return JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as JsonFile;
  }

  private save(data: JsonFile): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf8');
  }

  async getStaff(userId: string): Promise<StaffAssignment | undefined> {
    return this.load().staff.find((s) => s.userId === userId);
  }

  async listStaff(): Promise<StaffAssignment[]> {
    return this.load().staff;
  }

  async upsertStaff(row: StaffAssignment): Promise<void> {
    const data = this.load();
    const i = data.staff.findIndex((s) => s.userId === row.userId);
    if (i >= 0) data.staff[i] = row;
    else data.staff.push(row);
    this.save(data);
  }

  async countByRole(role: StaffRole, status: StaffAssignment['status'] = 'active'): Promise<number> {
    return this.load().staff.filter((s) => s.staffRole === role && s.status === status).length;
  }

  async appendAudit(
    event: Omit<SecurityAuditEvent, 'id' | 'createdAt'>
  ): Promise<SecurityAuditEvent> {
    const data = this.load();
    const row: SecurityAuditEvent = {
      ...event,
      id: `asec_${crypto.randomBytes(8).toString('hex')}`,
      createdAt: new Date().toISOString(),
    };
    data.audit.unshift(row);
    data.audit = data.audit.slice(0, 5000);
    this.save(data);
    return row;
  }

  async listAudit(limit = 100): Promise<SecurityAuditEvent[]> {
    return this.load().audit.slice(0, limit);
  }

  async getMfa(userId: string): Promise<MfaSecretRecord | undefined> {
    return this.load().mfaSecrets.find((m) => m.userId === userId);
  }

  async saveMfa(row: MfaSecretRecord): Promise<void> {
    const data = this.load();
    const i = data.mfaSecrets.findIndex((m) => m.userId === row.userId);
    if (i >= 0) data.mfaSecrets[i] = row;
    else data.mfaSecrets.push(row);
    this.save(data);
  }

  async listRecoveryCodes(userId: string): Promise<RecoveryCodeRecord[]> {
    return this.load().recoveryCodes.filter((c) => c.userId === userId && !c.usedAt);
  }

  async replaceRecoveryCodes(userId: string, codes: RecoveryCodeRecord[]): Promise<void> {
    const data = this.load();
    data.recoveryCodes = data.recoveryCodes.filter((c) => c.userId !== userId).concat(codes);
    this.save(data);
  }
}

export function createAdminEnterpriseStore(opts: CreateAdminEnterpriseStoreOpts): AdminEnterpriseStore {
  if (opts.storageBackend === 'postgres') {
    if (!opts.db) {
      throw new Error(
        'AdminEnterpriseStore: STORAGE_BACKEND=postgres requires AppDatabase (no silent JSON fallback).'
      );
    }
    return new PgAdminEnterpriseStore(opts.db);
  }
  if (opts.isProd) {
    throw new Error('AdminEnterpriseStore: production requires STORAGE_BACKEND=postgres.');
  }
  return new JsonAdminEnterpriseStore(opts.dataDir);
}