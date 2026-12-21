import { desc, eq, and, isNull, sql } from 'drizzle-orm';
import crypto from 'node:crypto';
import type { AppDatabase } from '../db/client';
import {
  adminMfaRecoveryCodes,
  adminMfaSecrets,
  adminSecurityAudit,
  adminStaffAssignments,
} from '../db/schema';
import type { StaffRole } from './rbac';
import type {
  AdminEnterpriseStore,
  MfaSecretRecord,
  RecoveryCodeRecord,
  SecurityAuditEvent,
  StaffAssignment,
} from './enterpriseStore';

function rowToStaff(row: typeof adminStaffAssignments.$inferSelect): StaffAssignment {
  return {
    userId: row.userId,
    staffRole: row.staffRole as StaffRole,
    status: row.status as StaffAssignment['status'],
    ownerProtected: row.ownerProtected,
    mustChangePassword: row.mustChangePassword,
    mfaEnabled: row.mfaEnabled,
    invitedAt: row.invitedAt?.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export class PgAdminEnterpriseStore implements AdminEnterpriseStore {
  constructor(private readonly db: AppDatabase) {}

  async getStaff(userId: string): Promise<StaffAssignment | undefined> {
    const rows = await this.db
      .select()
      .from(adminStaffAssignments)
      .where(eq(adminStaffAssignments.userId, userId))
      .limit(1);
    return rows[0] ? rowToStaff(rows[0]) : undefined;
  }

  async listStaff(): Promise<StaffAssignment[]> {
    const rows = await this.db.select().from(adminStaffAssignments);
    return rows.map(rowToStaff);
  }

  async upsertStaff(row: StaffAssignment): Promise<void> {
    await this.db
      .insert(adminStaffAssignments)
      .values({
        userId: row.userId,
        staffRole: row.staffRole,
        status: row.status,
        ownerProtected: row.ownerProtected,
        mustChangePassword: row.mustChangePassword,
        mfaEnabled: row.mfaEnabled,
        invitedAt: row.invitedAt ? new Date(row.invitedAt) : null,
        updatedAt: new Date(row.updatedAt),
      })
      .onConflictDoUpdate({
        target: adminStaffAssignments.userId,
        set: {
          staffRole: row.staffRole,
          status: row.status,
          ownerProtected: row.ownerProtected,
          mustChangePassword: row.mustChangePassword,
          mfaEnabled: row.mfaEnabled,
          invitedAt: row.invitedAt ? new Date(row.invitedAt) : null,
          updatedAt: new Date(row.updatedAt),
        },
      });
  }

  async countByRole(role: StaffRole, status: StaffAssignment['status'] = 'active'): Promise<number> {
    const rows = await this.db
      .select({ n: sql<number>`count(*)::int` })
      .from(adminStaffAssignments)
      .where(and(eq(adminStaffAssignments.staffRole, role), eq(adminStaffAssignments.status, status)));
    return rows[0]?.n ?? 0;
  }

  async appendAudit(
    event: Omit<SecurityAuditEvent, 'id' | 'createdAt'>
  ): Promise<SecurityAuditEvent> {
    const id = `asec_${crypto.randomBytes(8).toString('hex')}`;
    const createdAt = new Date();
    await this.db.insert(adminSecurityAudit).values({
      id,
      actorUserId: event.actorUserId ?? null,
      eventType: event.eventType,
      payload: event.payload,
      createdAt,
    });
    return {
      id,
      actorUserId: event.actorUserId,
      eventType: event.eventType,
      payload: event.payload,
      createdAt: createdAt.toISOString(),
    };
  }

  async listAudit(limit = 100): Promise<SecurityAuditEvent[]> {
    const rows = await this.db
      .select()
      .from(adminSecurityAudit)
      .orderBy(desc(adminSecurityAudit.createdAt))
      .limit(limit);
    return rows.map((r) => ({
      id: r.id,
      actorUserId: r.actorUserId ?? undefined,
      eventType: r.eventType,
      payload: (r.payload as Record<string, unknown>) ?? {},
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async getMfa(userId: string): Promise<MfaSecretRecord | undefined> {
    const rows = await this.db
      .select()
      .from(adminMfaSecrets)
      .where(eq(adminMfaSecrets.userId, userId))
      .limit(1);
    const r = rows[0];
    if (!r) return undefined;
    return {
      userId: r.userId,
      secretHash: r.secretHash,
      enabledAt: r.enabledAt?.toISOString(),
      lastTotpStep: r.lastTotpStep ?? undefined,
    };
  }

  async saveMfa(row: MfaSecretRecord): Promise<void> {
    await this.db
      .insert(adminMfaSecrets)
      .values({
        userId: row.userId,
        secretHash: row.secretHash,
        enabledAt: row.enabledAt ? new Date(row.enabledAt) : null,
        lastTotpStep: row.lastTotpStep ?? null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: adminMfaSecrets.userId,
        set: {
          secretHash: row.secretHash,
          enabledAt: row.enabledAt ? new Date(row.enabledAt) : null,
          lastTotpStep: row.lastTotpStep ?? null,
          updatedAt: new Date(),
        },
      });
  }

  async listRecoveryCodes(userId: string): Promise<RecoveryCodeRecord[]> {
    const rows = await this.db
      .select()
      .from(adminMfaRecoveryCodes)
      .where(and(eq(adminMfaRecoveryCodes.userId, userId), isNull(adminMfaRecoveryCodes.usedAt)));
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      codeHash: r.codeHash,
      usedAt: r.usedAt?.toISOString(),
    }));
  }

  async replaceRecoveryCodes(userId: string, codes: RecoveryCodeRecord[]): Promise<void> {
    await this.db.delete(adminMfaRecoveryCodes).where(eq(adminMfaRecoveryCodes.userId, userId));
    if (codes.length === 0) return;
    await this.db.insert(adminMfaRecoveryCodes).values(
      codes.map((c) => ({
        id: c.id,
        userId: c.userId,
        codeHash: c.codeHash,
        usedAt: c.usedAt ? new Date(c.usedAt) : null,
        createdAt: new Date(),
      }))
    );
  }
}