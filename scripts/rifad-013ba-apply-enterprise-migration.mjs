#!/usr/bin/env node
/** Apply drizzle/0016_admin_enterprise_security.sql to isolated PG (idempotent). */
import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sqlPath = path.join(ROOT, 'drizzle/0016_admin_enterprise_security.sql');
const envFile = process.env.MIRBAH_PG_ISOLATED_ENV;
if (!envFile) {
  console.error('MIRBAH_PG_ISOLATED_ENV required');
  process.exit(2);
}
const env = {};
for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
  const t = line.trim();
  if (!t || t.startsWith('#')) continue;
  const eq = t.indexOf('=');
  if (eq > 0) env[t.slice(0, eq)] = t.slice(eq + 1);
}
const pool = new pg.Pool({
  host: env.PGHOST,
  port: Number(env.PGPORT),
  database: env.PGDATABASE,
  user: env.PGUSER,
  password: env.PGPASSWORD,
});
const sql = fs.readFileSync(sqlPath, 'utf8');
await pool.query(sql);
await pool.end();
console.log(JSON.stringify({ ok: true, applied: '0016_admin_enterprise_security.sql' }, null, 2));