/**
 * Applies drizzle SQL migrations (additive). Default: dry-run lists pending only.
 * Usage:
 *   npx tsx scripts/run-drizzle-migrate.ts --dry-run
 *   npx tsx scripts/run-drizzle-migrate.ts --apply
 *   npx tsx scripts/run-drizzle-migrate.ts --apply --through 0006_commission_receipts_and_partial_sales
 */
import { readMigrationFiles } from 'drizzle-orm/migrator';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolvePostgresConfigFromEnv } from '../server/config';
import { createDb, createPgPool } from '../server/db/client';
import { loadEnvForEntryPoint } from '../server/env';

loadEnvForEntryPoint();

function getArgValue(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  return idx !== -1 ? process.argv[idx + 1] : undefined;
}

const args = new Set(process.argv.slice(2));
const apply = args.has('--apply');
const dryRun = args.has('--dry-run') || !apply;
const throughTag = getArgValue('through');

const cfg = resolvePostgresConfigFromEnv(process.env, false);
if (!cfg) {
  console.error('PostgreSQL not configured; migrations skipped.');
  process.exit(2);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const migrationsFolder = path.join(root, 'drizzle');

if (dryRun) {
  console.log(
    JSON.stringify(
      {
        dryRun: true,
        migrationsFolder,
        message: 'Dry-run only. Re-run with --apply on a disposable database to execute.',
      },
      null,
      2
    )
  );
  process.exit(0);
}

const pool = createPgPool(cfg);
const db = createDb(pool);
try {
  if (throughTag) {
    const journalPath = path.join(migrationsFolder, 'meta', '_journal.json');
    const journal = JSON.parse(fs.readFileSync(journalPath, 'utf8')) as {
      entries: Array<{ idx: number; tag: string }>;
    };
    const matchIdx = journal.entries.findIndex(
      (e) => e.tag === throughTag || e.tag.startsWith(`${throughTag}_`) || e.tag.startsWith(throughTag)
    );
    if (matchIdx < 0) {
      throw new Error(`--through tag not found in journal: ${throughTag}`);
    }
    const all = readMigrationFiles({ migrationsFolder });
    const sliced = all.slice(0, matchIdx + 1);
    type DrizzleMigrator = {
      dialect: {
        migrate: (
          migrations: unknown[],
          session: unknown,
          config: { migrationsFolder: string }
        ) => Promise<void>;
      };
      session: unknown;
    };
    const migrator = db as unknown as DrizzleMigrator;
    await migrator.dialect.migrate(sliced, migrator.session, { migrationsFolder });
    console.log(
      JSON.stringify(
        {
          ok: true,
          applied: true,
          through: journal.entries[matchIdx].tag,
          migrationsFolder,
          appliedCount: sliced.length,
        },
        null,
        2
      )
    );
  } else {
    await migrate(db, { migrationsFolder });
    console.log(JSON.stringify({ ok: true, applied: true, migrationsFolder }, null, 2));
  }
} finally {
  await pool.end().catch(() => {});
}