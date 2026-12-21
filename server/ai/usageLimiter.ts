import { RateLimiter } from '../auth/rateLimit';
import type { RateLimitStore } from '../auth/rateLimitStore';
import { InMemoryRateLimitStore, incrementRateLimitCounter } from '../auth/rateLimitStore';
import type { AiUsageSnapshot } from './types';

export interface AiUsageLimiterOptions {
  rateLimitPerMinute: number;
  dailyUserQuota: number;
  dailyIpQuota: number;
  now?: () => number;
  /** SEC-AI-01 + SEC-RATE-01: shared store for multi-instance daily + burst limits. */
  store?: RateLimitStore;
  /** Production Postgres path: refuse silent in-memory fallback. */
  requireSharedStore?: boolean;
}

export interface AiConsumeResult {
  allowed: boolean;
  reason?: 'rate_limited' | 'daily_quota_exceeded';
  retryAfterSeconds: number;
  usage: AiUsageSnapshot;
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

function dailyBucketKey(scopedActorKey: string, dayKey: string): string {
  return `ai:day:${scopedActorKey}:${dayKey}`;
}

export class AiUsageLimiter {
  private readonly minuteLimiter: RateLimiter;
  private readonly store: RateLimitStore;
  private readonly now: () => number;
  private readonly dailyUserQuota: number;
  private readonly dailyIpQuota: number;

  constructor(opts: AiUsageLimiterOptions) {
    if (opts.requireSharedStore && !opts.store) {
      throw new Error(
        'AI usage limits require a shared RateLimitStore in production (RATE_LIMIT_BACKEND=postgres).'
      );
    }
    this.now = opts.now || Date.now;
    this.dailyUserQuota = opts.dailyUserQuota;
    this.dailyIpQuota = opts.dailyIpQuota;
    this.store = opts.store || new InMemoryRateLimitStore();
    this.minuteLimiter = new RateLimiter({
      max: opts.rateLimitPerMinute,
      windowMs: 60_000,
      now: this.now,
      store: this.store,
    });
  }

  private getKeyAndLimit(actorKey: string, isAuthenticated: boolean): { key: string; limit: number } {
    return {
      key: isAuthenticated ? `usr:${actorKey}` : `guest:${actorKey}`,
      limit: isAuthenticated ? this.dailyUserQuota : this.dailyIpQuota,
    };
  }

  private async readDailyCount(scopedKey: string, ts: number): Promise<number> {
    const dayKey = utcDayKey(ts);
    const bucketKey = dailyBucketKey(scopedKey, dayKey);
    const bucket = await this.store.read(bucketKey);
    if (!bucket || bucket.resetAt <= ts) return 0;
    return bucket.count;
  }

  async peek(actorKey: string, isAuthenticated: boolean): Promise<AiUsageSnapshot> {
    const ts = this.now();
    const { key, limit } = this.getKeyAndLimit(actorKey, isAuthenticated);
    const usedToday = await this.readDailyCount(key, ts);
    return {
      usedToday,
      dailyLimit: limit,
      remainingToday: Math.max(0, limit - usedToday),
      resetAtIso: nextUtcMidnightIso(ts),
    };
  }

  /** Reserve one AI turn: burst limit + UTC daily quota (shared store when configured). */
  async consume(actorKey: string, isAuthenticated: boolean): Promise<AiConsumeResult> {
    const ts = this.now();
    const { key, limit } = this.getKeyAndLimit(actorKey, isAuthenticated);
    const dayKey = utcDayKey(ts);
    const resetAtIso = nextUtcMidnightIso(ts);
    const dailyKey = dailyBucketKey(key, dayKey);
    const dailyResetAt = nextUtcMidnightMs(ts);

    const usedBefore = await this.readDailyCount(key, ts);
    if (usedBefore >= limit) {
      const retryAfterSeconds = Math.max(1, Math.ceil((dailyResetAt - ts) / 1000));
      return {
        allowed: false,
        reason: 'daily_quota_exceeded',
        retryAfterSeconds,
        usage: {
          usedToday: usedBefore,
          dailyLimit: limit,
          remainingToday: 0,
          resetAtIso,
        },
      };
    }

    const minuteCheck = await this.minuteLimiter.consume(`ai:rpm:${key}`);
    if (!minuteCheck.allowed) {
      return {
        allowed: false,
        reason: 'rate_limited',
        retryAfterSeconds: Math.max(1, Math.ceil(minuteCheck.retryAfterMs / 1000)),
        usage: {
          usedToday: usedBefore,
          dailyLimit: limit,
          remainingToday: Math.max(0, limit - usedBefore),
          resetAtIso,
        },
      };
    }

    const nextCount = await incrementRateLimitCounter(this.store, dailyKey, dailyResetAt, ts);
    if (nextCount > limit) {
      const retryAfterSeconds = Math.max(1, Math.ceil((dailyResetAt - ts) / 1000));
      return {
        allowed: false,
        reason: 'daily_quota_exceeded',
        retryAfterSeconds,
        usage: {
          usedToday: nextCount,
          dailyLimit: limit,
          remainingToday: 0,
          resetAtIso,
        },
      };
    }

    return {
      allowed: true,
      retryAfterSeconds: 0,
      usage: {
        usedToday: nextCount,
        dailyLimit: limit,
        remainingToday: Math.max(0, limit - nextCount),
        resetAtIso,
      },
    };
  }
}