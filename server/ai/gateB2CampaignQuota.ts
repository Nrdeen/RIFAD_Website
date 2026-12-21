/**
 * MIRBAH-006H-B2 — separate campaign ledger (does not mutate B1 80 cap).
 */
import fs from 'node:fs';
import path from 'node:path';
import type { OutboundKind } from './gateBEvaluationBudgetController';

export class GateB2CampaignQuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GateB2CampaignQuotaExceededError';
  }
}

export class GateB2CampaignRateLimitStopError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GateB2CampaignRateLimitStopError';
  }
}

type Surface = 'customer' | 'admin';

export interface GateB2OutboundRecord {
  atIso: string;
  surface: Surface;
  kind: OutboundKind;
  tier: 'T2' | 'T3' | 'PREFLIGHT';
  caseId?: string;
  model?: string;
  httpStatus?: number;
  latencyMs?: number;
}

export interface GateB2CampaignLimits {
  maxTotal: number;
  maxPerDay: number;
  minIntervalMsCustomer: number;
  minIntervalMsAdmin: number;
}

export const DEFAULT_B2_CAMPAIGN_LIMITS: GateB2CampaignLimits = {
  maxTotal: 200,
  maxPerDay: 50,
  minIntervalMsCustomer: 12_000,
  minIntervalMsAdmin: 30_000,
};

function utcDayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export class GateB2CampaignQuotaTracker {
  private dayKey: string;
  private dayCount = 0;
  private totalCount = 0;
  private lastOutboundAt = 0;

  constructor(
    private readonly limits: GateB2CampaignLimits,
    private readonly stateFile?: string,
    private readonly now: () => number = Date.now
  ) {
    this.dayKey = utcDayKey(this.now());
    if (stateFile) this.hydrate();
  }

  readonly ledger: GateB2OutboundRecord[] = [];

  private hydrate() {
    if (!this.stateFile || !fs.existsSync(this.stateFile)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.stateFile, 'utf8')) as {
        dayKey: string;
        dayCount: number;
        totalCount: number;
        ledger: GateB2OutboundRecord[];
      };
      this.dayKey = raw.dayKey;
      this.dayCount = raw.dayCount;
      this.totalCount = raw.totalCount;
      this.ledger.push(...(raw.ledger || []));
      const last = raw.ledger?.[raw.ledger.length - 1];
      if (last?.atIso) this.lastOutboundAt = Date.parse(last.atIso) || 0;
    } catch {
      /* fresh */
    }
  }

  persist() {
    if (!this.stateFile) return;
    fs.mkdirSync(path.dirname(this.stateFile), { recursive: true });
    const tmp = `${this.stateFile}.${process.pid}.tmp`;
    fs.writeFileSync(
      tmp,
      JSON.stringify(
        { dayKey: this.dayKey, dayCount: this.dayCount, totalCount: this.totalCount, ledger: this.ledger },
        null,
        2
      )
    );
    fs.renameSync(tmp, this.stateFile);
  }

  get snapshot() {
    return {
      limits: this.limits,
      dayKey: this.dayKey,
      dayOutbound: this.dayCount,
      totalOutbound: this.totalCount,
      remainingTotal: Math.max(0, this.limits.maxTotal - this.totalCount),
      remainingToday: Math.max(0, this.limits.maxPerDay - this.dayCount),
    };
  }

  async pace(surface: Surface): Promise<void> {
    const today = utcDayKey(this.now());
    if (today !== this.dayKey) {
      this.dayKey = today;
      this.dayCount = 0;
    }
    const minIv =
      surface === 'admin' ? this.limits.minIntervalMsAdmin : this.limits.minIntervalMsCustomer;
    const elapsed = this.now() - this.lastOutboundAt;
    if (this.lastOutboundAt > 0 && elapsed < minIv) {
      await new Promise((r) => setTimeout(r, minIv - elapsed));
    }
  }

  reserve(
    surface: Surface,
    kind: OutboundKind,
    tier: GateB2OutboundRecord['tier'],
    caseId?: string
  ): () => void {
    const today = utcDayKey(this.now());
    if (today !== this.dayKey) {
      this.dayKey = today;
      this.dayCount = 0;
    }
    if (this.totalCount >= this.limits.maxTotal) {
      throw new GateB2CampaignQuotaExceededError('B2 lifetime outbound cap reached.');
    }
    if (this.dayCount >= this.limits.maxPerDay) {
      throw new GateB2CampaignQuotaExceededError('B2 daily outbound cap reached.');
    }
    let done = false;
    return () => {
      if (done) return;
      done = true;
      this.totalCount += 1;
      this.dayCount += 1;
      this.lastOutboundAt = this.now();
      this.ledger.push({
        atIso: new Date(this.lastOutboundAt).toISOString(),
        surface,
        kind,
        tier,
        caseId,
      });
      this.persist();
    };
  }

  finalizeLast(patch: Partial<GateB2OutboundRecord>) {
    const last = this.ledger[this.ledger.length - 1];
    if (last) Object.assign(last, patch);
    this.persist();
  }

  onHttp429() {
    throw new GateB2CampaignRateLimitStopError('HTTP 429 — B2 stop per kickoff.');
  }
}