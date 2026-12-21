import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startIsolatedMirbah } from '../tests/helpers/isolatedMirbahHarness.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-07a', '06_PHASE_07A_JSON_PG_PARITY.json');

function loadEnvFile(file: string) {
  const env: Record<string, string> = {};
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([^#=]+)=(.*)$/);
    if (m) env[m[1].trim()] = m[2].trim();
  }
  return env;
}

async function workflow(baseUrl: string, label: string) {
  const origin = baseUrl;
  const phone = `05${String(Date.now() + (label === 'pg' ? 1 : 0)).slice(-8)}`;
  const password = 'Parity07A-Pass!xy';
  const register = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({
      name: `Parity ${label}`,
      phone,
      password,
      role: 'buyer',
    }),
  });
  const regBody = (await register.json()) as { user?: { id: string } };
  const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ phone, password }),
  });
  const loginOk = login.status;
  const dup = await fetch(`${baseUrl}/api/v1/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({
      name: 'Dup',
      phone,
      password,
      role: 'buyer',
    }),
  });
  return {
    label,
    registerStatus: register.status,
    userId: regBody.user?.id ?? null,
    loginStatus: loginOk,
    duplicatePhoneStatus: dup.status,
    listingsStatus: (await fetch(`${baseUrl}/api/v1/listings?limit=1`)).status,
    healthStatus: (await fetch(`${baseUrl}/api/v1/health`)).status,
  };
}

const jsonHandle = await startIsolatedMirbah({ serveFrontend: false });
const jsonFlow = await workflow(jsonHandle.baseUrl, 'json');
await jsonHandle.close();

let pgFlow: Record<string, unknown> = { note: 'skipped' };
const pgEnvPath = process.env.MIRBAH_PG_ISOLATED_ENV;
if (pgEnvPath && fs.existsSync(pgEnvPath)) {
  const pgHandle = await startIsolatedMirbah({
    serveFrontend: false,
    env: { ...loadEnvFile(pgEnvPath), STORAGE_BACKEND: 'postgres', RATE_LIMIT_BACKEND: 'postgres' },
  });
  pgFlow = await workflow(pgHandle.baseUrl, 'pg');
  await pgHandle.close();
}

const payload = {
  generatedAt: new Date().toISOString(),
  jsonIsolated: jsonFlow,
  pgIsolated: pgFlow,
  parity:
    jsonFlow.registerStatus === 201 &&
    jsonFlow.healthStatus === 200 &&
    (pgFlow as { registerStatus?: number }).registerStatus === 201
      ? 'workflows_align'
      : 'review',
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(payload, null, 2));
console.log(JSON.stringify(payload, null, 2));