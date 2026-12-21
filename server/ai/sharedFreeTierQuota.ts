/**
 * Owner-selected free-tier shared quota (gemini-3.5-flash-lite customer + admin).
 * Provider envelope: 15 RPM / 250k TPM / 500 RPD — operational defaults below.
 */
import fs from 'node:fs';
import path from 'node:path';
import type { OutboundKind } from './gateBEvaluationBudgetController';

export const SELECTED_FREE_TIER_TEXT_MODEL = 'gemini-3.5-flash-lite';
export const HISTORICAL_B1_ADMIN_MODEL = 'gemini-3.8-flash';

/** Provider-published shared flash-lite envelope (documentation). */
export const PROVIDER_FREE_TIER_ENVELOPE = {
  rpm: 15,
  tpm: 250_000,
  rpd: 500,
} as const;

export interface SharedFreeTierQuotaLimits {
  globalDailyOutbound: number;
  customerDailyOutbound: number;
  adminDailyOutbound: number;
  headroomDaily: number;
  globalRpm: number;
  tokensPerMinute: number;
  maxUsdSpend: number;
  minIntervalMs: number;
  model: string;
}

export const DEFAULT_SHARED_FREE_TIER_QUOTA_LIMITS: SharedFreeTierQuotaLimits = {
  globalDailyOutbound: 450,
  customerDailyOutbound: 370,
  adminDailyOutbound: 80,
  headroomDaily: 50,
  globalRpm: 12,
  tokensPerMinute: 200_000,
  maxUsdSpend: 0,
  minIntervalMs: 5_000,
  model: SELECTED_FREE_TIER_TEXT_MODEL,
};

export class SharedFreeTierQuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SharedFreeTierQuotaExceededError';
  }
}

type Surface = 'customer' | 'admin';

export interface SharedFreeTierOutboundRecord {
  atIso: string;
  surface: Surface;
  kind: OutboundKind;
  model: string;
  caseId?: string;
  committed: boolean;
  httpStatus?: number;
  totalTokens?: number;
}

function intFromEnv(
  env: Record<string, string | undefined>,
  key: string,
  fallback: number,
  min: number,
  max: number
): number {
  const raw = env[key]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < min || n > max) return fallback;
  return Math.floor(n);
}

export function loadSharedFreeTierQuotaLimits(
  env: Record<string, string | undefined> = process.env
): SharedFreeTierQuotaLimits {
  const base = { ...DEFAULT_SHARED_FREE_TIER_QUOTA_LIMITS };
  base.globalDailyOutbound = intFromEnv(env, 'AI_SHARED_DAILY_GLOBAL', base.globalDailyOutbound, 1, 500);
  base.customerDailyOutbound = intFromEnv(
    env,
    'AI_SHARED_DAILY_CUSTOMER',
    base.customerDailyOutbound,
    1,
    base.globalDailyOutbound
  );
  base.adminDailyOutbound = intFromEnv(
    env,
    'AI_SHARED_DAILY_ADMIN',
    base.adminDailyOutbound,
    1,
    base.globalDailyOutbound
  );
  base.headroomDaily = intFromEnv(env, 'AI_SHARED_DAILY_HEADROOM', base.headroomDaily, 0, 500);
  base.globalRpm = intFromEnv(env, 'AI_SHARED_RPM', base.globalRpm, 1, 15);
  base.tokensPerMinute = intFromEnv(env, 'AI_SHARED_TPM', base.tokensPerMinute, 1_000, 250_000);
  return base;
}

export function quotaUnavailableMessage(locale: 'ar' | 'en'): string {
  if (locale === 'ar') {
    return 'المساعد غير متاح مؤقتاً بسبب حد الحصة المجانية. يُرجى المحاولة لاحقاً.';
  }
  return 'The assistant is temporarily unavailable due to free-tier quota limits. Please try again later.';
}

interface PersistedQuotaState {
  dayKey: string;
  globalCount: number;
  customerCount: number;
  adminCount: number;
  ledger: SharedFreeTierOutboundRecord[];
}

function utcDayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export class SharedFreeTierQuotaTracker {
  private dayKey: string;
  private globalCount = 0;
  private customerCount = 0;
  private adminCount = 0;
  private lastOutboundAt = 0;
  private rpmWindow: number[] = [];
  private tpmWindow: Array<{ at: number; tokens: number }> = [];

  constructor(
    private readonly limits: SharedFreeTierQuotaLimits = DEFAULT_SHARED_FREE_TIER_QUOTA_LIMITS,
    private readonly stateFile?: string,
    private readonly now: () => number = Date.now
  ) {
    this.dayKey = utcDayKey(this.now());
    if (stateFile) this.hydrateFromDisk();
  }

  readonly ledger: SharedFreeTierOutboundRecord[] = [];

  private hydrateFromDisk() {
    if (!this.stateFile || !fs.existsSync(this.stateFile)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.stateFile, 'utf8')) as PersistedQuotaState;
      const today = utcDayKey(this.now());
      if (raw.dayKey !== today) return;
      this.dayKey = raw.dayKey;
      this.globalCount = raw.globalCount;
      this.customerCount = raw.customerCount;
      this.adminCount = raw.adminCount;
      this.ledger.push(...(raw.ledger || []));
      const last = raw.ledger?.[raw.ledger.length - 1];
      if (last?.atIso) this.lastOutboundAt = Date.parse(last.atIso) || 0;
    } catch {
      /* ignore corrupt state — start fresh for the day */
    }
  }

  private persist() {
    if (!this.stateFile) return;
    const dir = path.dirname(this.stateFile);
    fs.mkdirSync(dir, { recursive: true });
    const payload: PersistedQuotaState = {
      dayKey: this.dayKey,
      globalCount: this.globalCount,
      customerCount: this.customerCount,
      adminCount: this.adminCount,
      ledger: this.ledger,
    };
    const tmp = `${this.stateFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload));
    fs.renameSync(tmp, this.stateFile);
  }

  get snapshot() {
    return {
      limits: this.limits,
      dayKey: this.dayKey,
      globalOutbound: this.globalCount,
      customerOutbound: this.customerCount,
      adminOutbound: this.adminCount,
      remainingGlobal: Math.max(0, this.limits.globalDailyOutbound - this.globalCount),
      remainingCustomer: Math.max(0, this.limits.customerDailyOutbound - this.customerCount),
      remainingAdmin: Math.max(0, this.limits.adminDailyOutbound - this.adminCount),
    };
  }

  async paceBeforeOutbound(): Promise<void> {
    const ts = this.now();
    const today = utcDayKey(ts);
    if (today !== this.dayKey) {
      this.dayKey = today;
      this.globalCount = 0;
      this.customerCount = 0;
      this.adminCount = 0;
      this.ledger.length = 0;
      this.rpmWindow = [];
      this.tpmWindow = [];
    }
    const elapsed = ts - this.lastOutboundAt;
    if (this.lastOutboundAt > 0 && elapsed < this.limits.minIntervalMs) {
      await new Promise((r) => setTimeout(r, this.limits.minIntervalMs - elapsed));
    }
    const now = this.now();
    this.rpmWindow = this.rpmWindow.filter((t) => now - t < 60_000);
    if (this.rpmWindow.length >= this.limits.globalRpm) {
      const wait = 60_000 - (now - this.rpmWindow[0]);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
    this.tpmWindow = this.tpmWindow.filter((e) => now - e.at < 60_000);
    const tpmUsed = this.tpmWindow.reduce((s, e) => s + e.tokens, 0);
    if (tpmUsed >= this.limits.tokensPerMinute) {
      const oldest = this.tpmWindow[0]?.at ?? now;
      const wait = 60_000 - (now - oldest);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
  }

  /** Reserve and immediately commit one outbound unit (counts failures and tool follow-ups). */
  reserveOutbound(surface: Surface, kind: OutboundKind, caseId?: string): SharedFreeTierOutboundRecord {
    if (this.globalCount >= this.limits.globalDailyOutbound) {
      throw new SharedFreeTierQuotaExceededError('Shared free-tier global daily outbound cap reached.');
    }
    const surfaceCap =
      surface === 'admin' ? this.limits.adminDailyOutbound : this.limits.customerDailyOutbound;
    const surfaceCount = surface === 'admin' ? this.adminCount : this.customerCount;
    if (surfaceCount >= surfaceCap) {
      throw new SharedFreeTierQuotaExceededError(`Shared free-tier ${surface} daily cap reached.`);
    }
    this.globalCount += 1;
    if (surface === 'admin') this.adminCount += 1;
    else this.customerCount += 1;
    const at = this.now();
    this.lastOutboundAt = at;
    this.rpmWindow.push(at);
    const row: SharedFreeTierOutboundRecord = {
      atIso: new Date(at).toISOString(),
      surface,
      kind,
      model: this.limits.model,
      caseId,
      committed: true,
    };
    this.ledger.push(row);
    this.persist();
    return row;
  }

  finalizeLast(entry: Partial<SharedFreeTierOutboundRecord>) {
    const last = this.ledger[this.ledger.length - 1];
    if (!last) return;
    Object.assign(last, entry);
    if (entry.totalTokens && entry.totalTokens > 0) {
      this.tpmWindow.push({ at: this.now(), tokens: entry.totalTokens });
    }
    this.persist();
  }
}

export function createSharedFreeTierQuotaTracker(
  dataDir: string,
  limits = loadSharedFreeTierQuotaLimits()
): SharedFreeTierQuotaTracker {
  const file = path.join(dataDir, 'shared-free-tier-quota-state.json');
  return new SharedFreeTierQuotaTracker(limits, file);
}