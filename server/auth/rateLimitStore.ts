import fs from 'node:fs';
import path from 'node:path';
import { eq, lt, sql } from 'drizzle-orm';
import type { Pool } from 'pg';
import type { AppDatabase } from '../db/client';
import { rateLimitBuckets } from '../db/schema';

export interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export type RateLimitMaybePromise<T> = T | Promise<T>;

/** Shared persistence for SEC-RATE-01. Swap implementations when running multiple app instances. */
export interface RateLimitStore {
  read(key: string): RateLimitMaybePromise<RateLimitBucket | undefined>;
  write(key: string, bucket: RateLimitBucket): RateLimitMaybePromise<void>;
  remove(key: string): RateLimitMaybePromise<void>;
  pruneExpired(now: number): RateLimitMaybePromise<void>;
}

export class InMemoryRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, RateLimitBucket>();

  read(key: string): RateLimitBucket | undefined {
    return this.buckets.get(key);
  }

  write(key: string, bucket: RateLimitBucket): void {
    this.buckets.set(key, bucket);
  }

  remove(key: string): void {
    this.buckets.delete(key);
  }

  pruneExpired(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) this.buckets.delete(key);
    }
  }
}

/** Dev-friendly persistence across process restarts (single-node JSON backend only). */
export class JsonFileRateLimitStore implements RateLimitStore {
  private readonly filePath: string;
  private buckets = new Map<string, RateLimitBucket>();
  private dirty = false;

  constructor(dataDir: string, fileName = 'rate-limit-buckets.json') {
    this.filePath = path.join(dataDir, fileName);
    this.load();
  }

  private load(): void {
    if (!fs.existsSync(this.filePath)) return;
    try {
      const raw = JSON.parse(fs.readFileSync(this.filePath, 'utf8')) as Record<
        string,
        RateLimitBucket
      >;
      if (raw && typeof raw === 'object') {
        for (const [key, bucket] of Object.entries(raw)) {
          if (
            bucket &&
            typeof bucket.count === 'number' &&
            typeof bucket.resetAt === 'number'
          ) {
            this.buckets.set(key, bucket);
          }
        }
      }
    } catch {
      // Corrupt file: start empty; do not crash the server.
    }
  }

  private flush(): void {
    if (!this.dirty) return;
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    const obj: Record<string, RateLimitBucket> = {};
    for (const [key, bucket] of this.buckets) obj[key] = bucket;
    const tmp = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8');
    fs.renameSync(tmp, this.filePath);
    this.dirty = false;
  }

  read(key: string): RateLimitBucket | undefined {
    return this.buckets.get(key);
  }

  write(key: string, bucket: RateLimitBucket): void {
    this.buckets.set(key, bucket);
    this.dirty = true;
    this.flush();
  }

  remove(key: string): void {
    if (this.buckets.delete(key)) {
      this.dirty = true;
      this.flush();
    }
  }

  pruneExpired(now: number): void {
    let changed = false;
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetAt <= now) {
        this.buckets.delete(key);
        changed = true;
      }
    }
    if (changed) {
      this.dirty = true;
      this.flush();
    }
  }
}

/** Cross-instance rate limits in PostgreSQL (SEC-RATE-01). */
export class PostgresRateLimitStore implements RateLimitStore {
  constructor(private readonly db: AppDatabase) {}

  async read(key: string): Promise<RateLimitBucket | undefined> {
    const rows = await this.db
      .select()
      .from(rateLimitBuckets)
      .where(eq(rateLimitBuckets.bucketKey, key))
      .limit(1);
    const row = rows[0];
    if (!row) return undefined;
    return { count: row.count, resetAt: row.resetAtMs };
  }

  async write(key: string, bucket: RateLimitBucket): Promise<void> {
    await this.db
      .insert(rateLimitBuckets)
      .values({ bucketKey: key, count: bucket.count, resetAtMs: bucket.resetAt })
      .onConflictDoUpdate({
        target: rateLimitBuckets.bucketKey,
        set: { count: bucket.count, resetAtMs: bucket.resetAt },
      });
  }

  async remove(key: string): Promise<void> {
    await this.db.delete(rateLimitBuckets).where(eq(rateLimitBuckets.bucketKey, key));
  }

  async pruneExpired(now: number): Promise<void> {
    await this.db.delete(rateLimitBuckets).where(lt(rateLimitBuckets.resetAtMs, now));
  }

  /** SEC-AI-01 / SEC-RATE-01: single-row atomic increment for cross-instance daily quotas. */
  async incrementCounter(key: string, resetAt: number, now: number): Promise<number> {
    const rows = await this.db.execute<{ count: number }>(sql`
      INSERT INTO rate_limit_buckets AS r (bucket_key, count, reset_at_ms)
      VALUES (${key}, 1, ${resetAt})
      ON CONFLICT (bucket_key) DO UPDATE SET
        count = CASE WHEN r.reset_at_ms <= ${now} THEN 1 ELSE r.count + 1 END,
        reset_at_ms = CASE WHEN r.reset_at_ms <= ${now} THEN ${resetAt} ELSE r.reset_at_ms END
      RETURNING count
    `);
    const row = rows.rows[0];
    return row?.count ?? 1;
  }
}

async function resolveStore<T>(value: RateLimitMaybePromise<T>): Promise<T> {
  return await value;
}

/** Shared increment helper (Postgres uses atomic upsert; others read-modify-write). */
export async function incrementRateLimitCounter(
  store: RateLimitStore,
  key: string,
  resetAt: number,
  now: number
): Promise<number> {
  if (store instanceof PostgresRateLimitStore) {
    return store.incrementCounter(key, resetAt, now);
  }
  await resolveStore(store.pruneExpired(now));
  const bucket = await resolveStore(store.read(key));
  const current = bucket && bucket.resetAt > now ? bucket.count : 0;
  const next = current + 1;
  await resolveStore(store.write(key, { count: next, resetAt }));
  return next;
}

export type RateLimitBackend = 'memory' | 'json' | 'postgres';

export function createRateLimitStore(
  backend: RateLimitBackend,
  dataDir: string,
  db?: AppDatabase
): RateLimitStore {
  if (backend === 'postgres') {
    if (!db) {
      throw new Error('RATE_LIMIT_BACKEND=postgres requires an AppDatabase instance.');
    }
    return new PostgresRateLimitStore(db);
  }
  if (backend === 'json') return new JsonFileRateLimitStore(dataDir);
  return new InMemoryRateLimitStore();
}

/** Discovery helper: can we reach PostgreSQL without logging secrets? */
export async function probePostgresPool(pool: Pool): Promise<{
  ok: boolean;
  hasListingsTable: boolean;
  hasSplitTables: boolean;
  errorCode?: string;
}> {
  try {
    await pool.query('SELECT 1');
    const listings = await pool.query<{ exists: string | null }>(
      "SELECT to_regclass('public.listings')::text AS exists"
    );
    const split = await pool.query<{ exists: string | null }>(
      "SELECT to_regclass('public.contact_inquiries')::text AS exists"
    );
    return {
      ok: true,
      hasListingsTable: Boolean(listings.rows[0]?.exists),
      hasSplitTables: Boolean(split.rows[0]?.exists),
    };
  } catch (err: unknown) {
    const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : undefined;
    return { ok: false, hasListingsTable: false, hasSplitTables: false, errorCode: code };
  }
}