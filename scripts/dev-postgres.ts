/**
 * Starts a persistent local PostgreSQL cluster for Souq Al-Ghanam.
 * Data lives in data/postgres (gitignored). Credentials are written once to .env.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';

const root = process.cwd();
const envPath = path.join(root, '.env');
const dataDir = path.join(root, 'data', 'postgres');
const database = 'souqalghanam';

function readPassword(): string | undefined {
  if (!fs.existsSync(envPath)) return undefined;
  const match = fs.readFileSync(envPath, 'utf8').match(/^PGPASSWORD=(.*)$/m);
  const value = match?.[1]?.trim();
  return value || undefined;
}

function writeEnv(password: string): void {
  const url = `postgresql://postgres:${encodeURIComponent(password)}@127.0.0.1:5432/${database}`;
  const body = [
    'STORAGE_BACKEND=postgres',
    'PGHOST=127.0.0.1',
    'PGPORT=5432',
    `PGDATABASE=${database}`,
    'PGUSER=postgres',
    `PGPASSWORD=${password}`,
    `DATABASE_URL=${url}`,
    'PG_SSL_MODE=disable',
    '',
  ].join('\n');
  fs.writeFileSync(envPath, body, { encoding: 'utf8' });
}

function ensurePassword(): string {
  const existing = readPassword();
  if (existing) return existing;
  const password = crypto.randomBytes(24).toString('base64url');
  writeEnv(password);
  return password;
}

const password = ensurePassword();
const clusterReady = fs.existsSync(path.join(dataDir, 'PG_VERSION'));

const pg = new EmbeddedPostgres({
  databaseDir: dataDir,
  user: 'postgres',
  password,
  port: 5432,
  persistent: true,
  authMethod: 'scram-sha-256',
  autoRehydrateSymlinks: true,
  initdbFlags: ['--encoding=UTF8', '--no-locale'],
});

if (!clusterReady) {
  await pg.initialise();
}

await pg.start();

try {
  await pg.createDatabase(database);
  console.log(`Created database ${database}.`);
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  if (!/already exists/i.test(message)) throw err;
}

console.log(`PostgreSQL ready at 127.0.0.1:5432/${database}`);

await new Promise(() => {});
