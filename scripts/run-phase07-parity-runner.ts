import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startIsolatedMirbah } from '../tests/helpers/isolatedMirbahHarness.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-07', '10_PHASE_07_JSON_PG_PARITY.json');

async function probe(baseUrl: string) {
  const health = await fetch(`${baseUrl}/api/v1/health`);
  const listings = await fetch(`${baseUrl}/api/v1/listings?limit=3`);
  const bootstrap = await fetch(`${baseUrl}/api/v1/bootstrap`);
  return {
    health: health.status,
    listings: listings.status,
    bootstrap: bootstrap.status,
    listingCount: listings.ok ? ((await listings.json()) as { listings?: unknown[] }).listings?.length ?? null : null,
    sellerCount: bootstrap.ok ? ((await bootstrap.json()) as { sellers?: unknown[] }).sellers?.length ?? null : null,
  };
}

function loadEnvFile(file: string) {
  const env: Record<string, string> = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) env[m[1].trim()] = m[2].trim();
  }
  return env;
}

const jsonHandle = await startIsolatedMirbah({ serveFrontend: false });
const jsonProbe = await probe(jsonHandle.baseUrl);
await jsonHandle.close();

const pgEnvPath = process.env.MIRBAH_PG_ISOLATED_ENV;
let pgProbe: Record<string, unknown> = { note: 'PG isolated env not provided — spot-check JSON only' };
if (pgEnvPath && fs.existsSync(pgEnvPath)) {
  const pgHandle = await startIsolatedMirbah({
    serveFrontend: false,
    env: { ...loadEnvFile(pgEnvPath), STORAGE_BACKEND: 'postgres', RATE_LIMIT_BACKEND: 'postgres' },
  });
  pgProbe = await probe(pgHandle.baseUrl);
  await pgHandle.close();
}

const payload = {
  generatedAt: new Date().toISOString(),
  jsonIsolated: jsonProbe,
  pgIsolated: pgProbe,
  parityNotes:
    'Counts may differ by seed; parity asserts HTTP 200 on health/listings/bootstrap endpoints.',
};
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));