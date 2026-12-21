import type { RateLimitStore } from '../auth/rateLimitStore';
import { InMemoryRateLimitStore, incrementRateLimitCounter } from '../auth/rateLimitStore';

export interface AiGlobalProviderBudgetOptions {
  /** null = unlimited (dev/mock paths). */
  dailyLimit: number | null;
  now?: () => number;
  store?: RateLimitStore;
  requireSharedStore?: boolean;
}

export interface AiGlobalBudgetSnapshot {
  configured: boolean;
  dailyLimit: number | null;
  usedToday: number;
  remainingToday: number | null;
  resetAtIso: string;
}

export interface AiGlobalBudgetConsumeResult {
  allowed: boolean;
  reason?: 'global_provider_budget_exceeded' | 'global_provider_budget_not_configured';
  retryAfterSeconds: number;
  snapshot: AiGlobalBudgetSnapshot;
}

function utcDayKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function nextUtcMidnightMs(ts: number): number {
  const d = new Date(ts);
  d.setUTCHours(24, 0, 0, 0);
  return d.getTime();
}

function nextUtcMidnightIso(ts: number): string {
  return new Date(nextUtcMidnightMs(ts)).toISOString();
}

const GLOBAL_KEY_PREFIX = 'ai:provider:global:';

export class AiGlobalProviderBudget {
  private readonly store: RateLimitStore;
  private readonly now: () => number;
  private readonly dailyLimit: number | null;

  constructor(opts: AiGlobalProviderBudgetOptions) {
    if (opts.requireSharedStore && !opts.store) {
      throw new Error(
        'AI global provider budget requires a shared RateLimitStore in production.'
      );
    }
    this.dailyLimit = opts.dailyLimit;
    this.now = opts.now || Date.now;
    this.store = opts.store || new InMemoryRateLimitStore();
  }

  isRequiredButMissing(requireBudget: boolean): boolean {
    return requireBudget && this.dailyLimit === null;
  }

  async peek(): Promise<AiGlobalBudgetSnapshot> {
    const ts = this.now();
    const resetAtIso = nextUtcMidnightIso(ts);
    if (this.dailyLimit === null) {
      return {
        configured: false,
        dailyLimit: null,
        usedToday: 0,
        remainingToday: null,
        resetAtIso,
      };
    }
    const dayKey = utcDayKey(ts);
    const bucket = await this.store.read(`${GLOBAL_KEY_PREFIX}${dayKey}`);
    const usedToday =
      bucket && bucket.resetAt > ts ? bucket.count : 0;
    return {
      configured: true,
      dailyLimit: this.dailyLimit,
      usedToday,
      remainingToday: Math.max(0, this.dailyLimit - usedToday),
      resetAtIso,
    };
  }

  /** Reserve one provider invocation cluster-wide (Gemini/mock upstream turn). */
  async consume(requireBudget: boolean): Promise<AiGlobalBudgetConsumeResult> {
    const ts = this.now();
    const resetAtIso = nextUtcMidnightIso(ts);
    const dailyResetAt = nextUtcMidnightMs(ts);

    if (this.isRequiredButMissing(requireBudget)) {
      return {
        allowed: false,
        reason: 'global_provider_budget_not_configured',
        retryAfterSeconds: 0,
        snapshot: {
          configured: false,
          dailyLimit: null,
          usedToday: 0,
          remainingToday: null,
          resetAtIso,
        },
      };
    }

    if (this.dailyLimit === null) {
      return {
        allowed: true,
        retryAfterSeconds: 0,
        snapshot: {
          configured: false,
          dailyLimit: null,
          usedToday: 0,
          remainingToday: null,
          resetAtIso,
        },
      };
    }

    const dayKey = utcDayKey(ts);
    const storeKey = `${GLOBAL_KEY_PREFIX}${dayKey}`;
    const bucket = await this.store.read(storeKey);
    const usedBefore = bucket && bucket.resetAt > ts ? bucket.count : 0;

    if (usedBefore >= this.dailyLimit) {
      return {
        allowed: false,
        reason: 'global_provider_budget_exceeded',
        retryAfterSeconds: Math.max(1, Math.ceil((dailyResetAt - ts) / 1000)),
        snapshot: {
          configured: true,
          dailyLimit: this.dailyLimit,
          usedToday: usedBefore,
          remainingToday: 0,
          resetAtIso,
        },
      };
    }

    const nextCount = await incrementRateLimitCounter(this.store, storeKey, dailyResetAt, ts);
    if (nextCount > this.dailyLimit) {
      return {
        allowed: false,
        reason: 'global_provider_budget_exceeded',
        retryAfterSeconds: Math.max(1, Math.ceil((dailyResetAt - ts) / 1000)),
        snapshot: {
          configured: true,
          dailyLimit: this.dailyLimit,
          usedToday: nextCount,
          remainingToday: 0,
          resetAtIso,
        },
      };
    }

    return {
      allowed: true,
      retryAfterSeconds: 0,
      snapshot: {
        configured: true,
        dailyLimit: this.dailyLimit,
        usedToday: nextCount,
        remainingToday: Math.max(0, this.dailyLimit - nextCount),
        resetAtIso,
      },
    };
  }
}