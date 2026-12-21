/**
 * RIFAD predeploy — journeys A–J smoke on :3002 (read-only HTTP, no mutations).
 * npx tsx scripts/rifad-predeploy-journey-smoke.ts
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = process.env.RIFAD_PREDEPLOY_BASE ?? 'http://127.0.0.1:3002';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/rifad-final-predeployment-master-audit/evidence/journeys-smoke-20261221.json'
);

const JOURNEYS: Array<{ id: string; label: string; paths: string[]; expectStatus?: number }> = [
  { id: 'A', label: 'Public home + live', paths: ['/api/v1/live', '/'] },
  { id: 'B', label: 'Public subscription plans API', paths: ['/api/v1/subscription-plans'] },
  { id: 'C', label: 'Public CMS read', paths: ['/api/v1/cms/public'] },
  { id: 'D', label: 'Login page shell', paths: ['/login'] },
  { id: 'E', label: 'Profile route (SPA)', paths: ['/profile'] },
  { id: 'F', label: 'Account overview', paths: ['/account/overview'] },
  { id: 'G', label: 'Admin portal entry', paths: ['/nasl-secure-admin/overview'] },
  { id: 'H', label: 'Admin enterprise', paths: ['/nasl-secure-admin/admin-access'] },
  { id: 'I', label: 'Admin commissions', paths: ['/nasl-secure-admin/commissions'] },
  { id: 'J', label: 'Admin subscription plans', paths: ['/nasl-secure-admin/subscription-plans'] },
];

async function check(urlPath: string) {
  const res = await fetch(`${BASE}${urlPath}`, {
    headers: { Accept: 'text/html,application/json' },
    redirect: 'follow',
  });
  return { path: urlPath, status: res.status, ok: res.status >= 200 && res.status < 400 };
}

async function main() {
  const results: Array<{
    id: string;
    label: string;
    status: 'PASS' | 'FAIL';
    checks: Awaited<ReturnType<typeof check>>[];
  }> = [];
  for (const j of JOURNEYS) {
    const checks = [];
    for (const p of j.paths) checks.push(await check(p));
    const pass = checks.every((c) => c.ok);
    results.push({ id: j.id, label: j.label, status: pass ? 'PASS' : 'FAIL', checks });
  }
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ base: BASE, at: new Date().toISOString(), results }, null, 2));
  console.log(JSON.stringify(results, null, 2));
  if (results.some((r) => r.status === 'FAIL')) process.exit(1);
}

main();