/**
 * Provider-boundary reservation + accounting (request units, not tokens).
 * Gate B eval mode is opt-in; disabled by default.
 */
export interface GateBEvaluationBudgetOptions {
  enabled: boolean;
  maxOutboundCalls: number;
  now?: () => number;
}

export class ProviderEmergencyStopError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderEmergencyStopError';
  }
}

export class ProviderEvaluationBudgetExceededError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderEvaluationBudgetExceededError';
  }
}

export type OutboundKind =
  | 'generateContent'
  | 'generateContentStream'
  | 'retry'
  | 'fallback'
  | 'tool_followup'
  | 'stt'
  | 'tts'
  | 'admin_generateContent';

export interface OutboundAccountingRecord {
  kind: OutboundKind;
  surface: 'customer' | 'admin';
  atIso: string;
}

export class GateBEvaluationBudgetController {
  private reserved = 0;
  private committed = 0;
  readonly ledger: OutboundAccountingRecord[] = [];

  constructor(
    private readonly opts: GateBEvaluationBudgetOptions,
    private readonly emergencyStop: () => boolean
  ) {}

  get enabled() {
    return this.opts.enabled;
  }

  get snapshot() {
    return {
      enabled: this.opts.enabled,
      maxOutboundCalls: this.opts.maxOutboundCalls,
      reserved: this.reserved,
      committed: this.committed,
      remaining: Math.max(0, this.opts.maxOutboundCalls - this.committed - this.reserved),
    };
  }

  /** Call immediately before any outbound provider API invocation. */
  reserve(surface: 'customer' | 'admin', kind: OutboundKind): { commit: () => void; abort: () => void } {
    if (this.emergencyStop()) {
      throw new ProviderEmergencyStopError('Provider emergency stop is active — outbound calls blocked.');
    }
    if (!this.opts.enabled) {
      return {
        commit: () => {
          this.ledger.push({ kind, surface, atIso: new Date().toISOString() });
        },
        abort: () => undefined,
      };
    }
    if (this.committed + this.reserved >= this.opts.maxOutboundCalls) {
      throw new ProviderEvaluationBudgetExceededError('Gate B evaluation outbound budget exceeded.');
    }
    this.reserved += 1;
    let settled = false;
    return {
      commit: () => {
        if (settled) return;
        settled = true;
        this.reserved -= 1;
        this.committed += 1;
        this.ledger.push({ kind, surface, atIso: new Date().toISOString() });
      },
      abort: () => {
        if (settled) return;
        settled = true;
        this.reserved -= 1;
      },
    };
  }
}