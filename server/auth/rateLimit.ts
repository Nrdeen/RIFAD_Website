import type { RateLimitBucket, RateLimitMaybePromise, RateLimitStore } from './rateLimitStore';
import { InMemoryRateLimitStore } from './rateLimitStore';

export interface RateLimiterOptions {
  max: number;
  windowMs: number;
  now?: () => number;
  store?: RateLimitStore;
}

async function resolve<T>(value: RateLimitMaybePromise<T>): Promise<T> {
  return await value;
}

/** Fixed-window counter keyed by an arbitrary string. Backend via RateLimitStore (SEC-RATE-01). */
export class RateLimiter {
  private readonly now: () => number;
  private readonly store: RateLimitStore;

  constructor(private readonly opts: RateLimiterOptions) {
    this.now = opts.now || Date.now;
    this.store = opts.store || new InMemoryRateLimitStore();
  }

  private async bucket(key: string): Promise<RateLimitBucket | undefined> {
    const b = await resolve(this.store.read(key));
    if (b && b.resetAt <= this.now()) {
      await resolve(this.store.remove(key));
      return undefined;
    }
    return b;
  }

  /** Is the key currently blocked? Does not count. */
  async check(key: string): Promise<{ allowed: boolean; retryAfterMs: number }> {
    const b = await this.bucket(key);
    if (b && b.count >= this.opts.max) {
      return { allowed: false, retryAfterMs: b.resetAt - this.now() };
    }
    return { allowed: true, retryAfterMs: 0 };
  }

  /** Records one event (e.g. a failed login). */
  async hit(key: string): Promise<void> {
    await resolve(this.store.pruneExpired(this.now()));
    const b = await this.bucket(key);
    if (b) {
      await resolve(this.store.write(key, { count: b.count + 1, resetAt: b.resetAt }));
    } else {
      await resolve(this.store.write(key, { count: 1, resetAt: this.now() + this.opts.windowMs }));
    }
  }

  /** check + hit in one step; returns allowed=false (without counting) if already over the limit. */
  async consume(key: string): Promise<{ allowed: boolean; retryAfterMs: number }> {
    const state = await this.check(key);
    if (state.allowed) await this.hit(key);
    return state;
  }

  async reset(key: string): Promise<void> {
    await resolve(this.store.remove(key));
  }
}