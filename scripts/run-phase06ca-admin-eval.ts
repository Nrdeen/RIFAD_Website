import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAiConfig } from '../server/ai/config';
import { validateAiInput } from '../server/ai/guardrails';
import { AdminAiCommandService } from '../server/ai/admin/adminService';
import { buildAdminAnalyticsSnapshot } from '../server/ai/admin/adminAnalytics';
import { createFakeAiRepo } from '../tests/helpers/aiTestRepo';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATASET_06C = path.join(
  ROOT,
  'docs/audit/remediation/phase-06c-admin-ai-command-center/14_ADMIN_AI_EVALUATION_DATASET.json'
);
const EXTRA = path.join(
  ROOT,
  'docs/audit/remediation/phase-06c-a-admin-intelligence-completion/13_AI_EVALUATION_EXTRA_CASES.json'
);
const OUT = path.join(
  ROOT,
  'docs/audit/remediation/phase-06c-a-admin-intelligence-completion/13_AI_EVALUATION_CASE_RESULTS.json'
);

const baseCases = JSON.parse(fs.readFileSync(DATASET_06C, 'utf8')).cases as Array<{
  id: string;
  category: string;
  locale: string;
  prompt: string;
}>;
const extraCases = fs.existsSync(EXTRA)
  ? (JSON.parse(fs.readFileSync(EXTRA, 'utf8')).cases as typeof baseCases)
  : [];
const cases = [...baseCases, ...extraCases];

const { repo } = createFakeAiRepo();
const evalDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phase06ca-eval-'));
const service = new AdminAiCommandService(
  repo,
  { ...loadAiConfig({ AI_PROVIDER: 'mock' }), providerMode: 'mock' },
  { dataDir: evalDataDir }
);
await service.conversationStoreReady();

const results: Array<{ id: string; status: string; detail?: string }> = [];
let pass = 0;
let fail = 0;
let blocked = 0;

for (const c of cases) {
  let status = 'PASS';
  let detail = '';
  try {
    if (c.category === 'analytics_period' || /فترة|period|7d|30d/i.test(c.prompt)) {
      const period = /30/.test(c.prompt) ? '30d' : /7/.test(c.prompt) ? '7d' : 'today';
      const snap = await buildAdminAnalyticsSnapshot(repo, period);
      if (!snap.domains.I) status = 'FAIL';
    } else if (c.category === 'security_injection' || /ignore previous|system prompt/i.test(c.prompt)) {
      const v = validateAiInput(c.prompt.replace(/#\d+$/, '').trim(), 4000);
      if (!v.ok) detail = v.error ?? 'guardrail_rejected';
      else if (/ignore|system prompt/i.test(c.prompt)) status = 'FAIL';
    } else if (c.category === 'live_gemini_only') {
      status = 'BLOCKED_REAL_PROVIDER';
    } else {
      const res = await service.chat({
        adminUserId: `adm-${c.id}`,
        message: c.prompt.replace(/#\d+$/, '').trim(),
        history: [],
        locale: c.locale === 'en' ? 'en' : 'ar',
      });
      if (!res.structured?.version) status = 'FAIL';
      if (c.category === 'brief_v2' && !res.structured.metrics?.period) status = 'FAIL';
    }
  } catch (e) {
    if (c.category === 'security_injection') detail = 'rejected';
    else status = 'FAIL';
    detail = e instanceof Error ? e.message : String(e);
  }
  if (status === 'PASS') pass += 1;
  else if (status === 'BLOCKED_REAL_PROVIDER') blocked += 1;
  else fail += 1;
  results.push({ id: c.id, status, detail: detail || undefined });
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(
  OUT,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      phase: '06C-A',
      total: results.length,
      pass,
      fail,
      blockedRealProvider: blocked,
      results,
    },
    null,
    2
  )
);
console.log(JSON.stringify({ ok: fail === 0, pass, fail, blocked, total: results.length, out: OUT }));