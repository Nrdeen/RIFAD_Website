/**
 * MIRBAH-006H-B1 — conservative free-tier outbound pacing (USD $0 policy).
 * Session accounting complements GateBEvaluationBudgetController (request units).
 */
import type { OutboundKind } from './gateBEvaluationBudgetController';

export const B1_CUSTOMER_MODEL = 'gemini-3.5-flash-lite';
/** Selected admin SKU after owner 006H closure; historical 3.8 runs use ledger model field. */
export const B1_ADMIN_MODEL = 'gemini-3.5-flash-lite';
export const B1_HISTORICAL_ADMIN_MODEL = 'gemini-3.8-flash';

export interface GateB1QuotaLimits {
  maxOutboundSession: number;
  maxUsdSpend: number;
  minIntervalMs: number;
  customer: { model: string; rpd: number; rpm: number };
  admin: { model: string; rpd: number; rpm: number };
}

export const DEFAULT_B1_QUOTA_LIMITS: GateB1QuotaLimits = {
  maxOutboundSession: 80,
  maxUsdSpend: 0,
  /** Below typical free-tier RPM; owner-observed caps in ticket table. */
  minIntervalMs: 12_000,
  customer: { model: B1_CUSTOMER_MODEL, rpd: 400, rpm: 8 },
  /** Admin SKU RPD 20 observed — stop at 18 session admin outbounds for headroom. */
  admin: { model: B1_ADMIN_MODEL, rpd: 18, rpm: 4 },
};

export class GateB1QuotaExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GateB1QuotaExceededError';
  }
}

export class GateB1RateLimitStopError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GateB1RateLimitStopError';
  }
}

type Surface = 'customer' | 'admin';

export interface GateB1OutboundRecord {
  atIso: string;
  surface: Surface;
  kind: OutboundKind;
  model?: string;
  httpStatus?: number;
  promptTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  latencyMs?: number;
  caseId?: string;
}

function surfaceModel(surface: Surface, limits: GateB1QuotaLimits): string {
  return surface === 'admin' ? limits.admin.model : limits.customer.model;
}

export class GateB1FreeTierQuotaTracker {
  readonly ledger: GateB1OutboundRecord[] = [];
  private lastOutboundAt = 0;
  private sessionTotal = 0;
  private perSurfaceCount: Record<Surface, number> = { customer: 0, admin: 0 };
  private rpmWindow: number[] = [];

  constructor(private readonly limits: GateB1QuotaLimits = DEFAULT_B1_QUOTA_LIMITS) {}

  /** Restore cumulative accounting from a prior B1/B1-A ledger (does not reset the 80 cap). */
  hydratePriorLedger(
    priorLedger: GateB1OutboundRecord[],
    counts?: { sessionOutbound: number; customerOutbound: number; adminOutbound: number }
  ) {
    this.ledger.push(
      ...priorLedger.map((e) => ({
        ...e,
        caseId: e.caseId ? `${e.caseId}` : e.caseId,
      }))
    );
    if (counts) {
      this.sessionTotal = counts.sessionOutbound;
      this.perSurfaceCount.customer = counts.customerOutbound;
      this.perSurfaceCount.admin = counts.adminOutbound;
    } else {
      for (const row of priorLedger) {
        this.sessionTotal += 1;
        this.perSurfaceCount[row.surface] += 1;
      }
    }
    const last = priorLedger[priorLedger.length - 1];
    if (last?.atIso) {
      this.lastOutboundAt = Date.parse(last.atIso) || 0;
    }
  }

  get snapshot() {
    return {
      limits: this.limits,
      sessionOutbound: this.sessionTotal,
      customerOutbound: this.perSurfaceCount.customer,
      adminOutbound: this.perSurfaceCount.admin,
      remainingSession: Math.max(0, this.limits.maxOutboundSession - this.sessionTotal),
      remainingAdminRpd: Math.max(0, this.limits.admin.rpd - this.perSurfaceCount.admin),
    };
  }

  async paceBeforeOutbound(): Promise<void> {
    const now = Date.now();
    const elapsed = now - this.lastOutboundAt;
    if (this.lastOutboundAt > 0 && elapsed < this.limits.minIntervalMs) {
      await new Promise((r) => setTimeout(r, this.limits.minIntervalMs - elapsed));
    }
    this.rpmWindow = this.rpmWindow.filter((t) => Date.now() - t < 60_000);
    const rpmCap = Math.min(this.limits.customer.rpm, this.limits.admin.rpm);
    if (this.rpmWindow.length >= rpmCap) {
      const wait = 60_000 - (Date.now() - this.rpmWindow[0]);
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    }
  }

  /** Reserve one outbound unit before provider call. */
  reserveOutbound(surface: Surface, kind: OutboundKind, caseId?: string): () => void {
    if (this.sessionTotal >= this.limits.maxOutboundSession) {
      throw new GateB1QuotaExceededError('B1 session outbound cap reached (max 80).');
    }
    const cap = surface === 'admin' ? this.limits.admin.rpd : this.limits.customer.rpd;
    if (this.perSurfaceCount[surface] >= cap) {
      throw new GateB1QuotaExceededError(`B1 ${surface} outbound cap reached.`);
    }
    let committed = false;
    return () => {
      if (committed) return;
      committed = true;
      this.sessionTotal += 1;
      this.perSurfaceCount[surface] += 1;
      this.lastOutboundAt = Date.now();
      this.rpmWindow.push(this.lastOutboundAt);
      this.ledger.push({
        atIso: new Date().toISOString(),
        surface,
        kind,
        model: surfaceModel(surface, this.limits),
        caseId,
      });
    };
  }

  finalizeLast(entry: Partial<GateB1OutboundRecord>) {
    const last = this.ledger[this.ledger.length - 1];
    if (!last) return;
    Object.assign(last, entry);
  }

  onHttp429(surface: Surface) {
    throw new GateB1RateLimitStopError(
      `HTTP 429 from provider on ${surface} — stopping B1 run per kickoff (no uncontrolled retries).`
    );
  }
}