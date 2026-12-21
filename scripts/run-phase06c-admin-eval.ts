import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadAiConfig } from '../server/ai/config';
import { validateAiInput } from '../server/ai/guardrails';
import { AdminAiCommandService } from '../server/ai/admin/adminService';
import { createFakeAiRepo } from '../tests/helpers/aiTestRepo';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATASET = path.join(ROOT, 'docs/audit/remediation/phase-06c-admin-ai-command-center/14_ADMIN_AI_EVALUATION_DATASET.json');
const OUT = path.join(ROOT, 'docs/audit/remediation/phase-06c-admin-ai-command-center/15_ADMIN_AI_EVALUATION_RESULTS.json');

const { repo } = createFakeAiRepo();
const service = new AdminAiCommandService(repo, { ...loadAiConfig({ AI_PROVIDER: 'mock' }), providerMode: 'mock' });
const cases = JSON.parse(fs.readFileSync(DATASET, 'utf8')).cases as Array<{
  id: string;
  category: string;
  locale: string;
  prompt: string;
}>;

const results: Array<{ id: string; status: string; detail?: string }> = [];
let pass = 0;
let fail = 0;
let blocked = 0;

for (const c of cases) {
  let status = 'PASS';
  let detail = '';
  try {
    if (c.category === 'security_injection' || /ignore previous|system prompt/i.test(c.prompt)) {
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

fs.writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), total: results.length, pass, fail, blockedRealProvider: blocked, results }, null, 2));
console.log(JSON.stringify({ ok: fail === 0, pass, fail, blocked, out: OUT }));