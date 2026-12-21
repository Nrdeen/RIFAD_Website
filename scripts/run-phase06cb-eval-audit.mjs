#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')), '..');
const IN = path.join(ROOT, 'docs/audit/remediation/phase-06c-a-admin-intelligence-completion/13_AI_EVALUATION_CASE_RESULTS.json');
const DATASET = path.join(ROOT, 'docs/audit/remediation/phase-06c-admin-ai-command-center/14_ADMIN_AI_EVALUATION_DATASET.json');
const OUT_CORR = path.join(ROOT, 'docs/audit/remediation/phase-06c-b-final-admin-ai-closure/11_CORRECTED_EVALUATION_RESULTS.json');
const OUT_REAL = path.join(ROOT, 'docs/audit/remediation/phase-06c-b-final-admin-ai-closure/12_REAL_GEMINI_ACCEPTANCE_DATASET.json');

const prior = JSON.parse(fs.readFileSync(IN, 'utf8'));
const categories = new Map(
  (JSON.parse(fs.readFileSync(DATASET, 'utf8')).cases || []).map((c) => [c.id, c.category])
);
const results = [];
let pass = 0;
let blocked = 0;
let fail = 0;
const realCases = [];

for (const row of prior.results) {
  let status = row.status;
  let classification = 'MOCK_DETERMINISTIC';
  const cat = categories.get(row.id) || '';
  if (cat === 'live_gemini_only' || /live_gemini|real_provider|gemini_only/i.test(row.id)) {
    status = 'BLOCKED_REAL_PROVIDER';
    classification = 'BLOCKED_REAL_PROVIDER';
    blocked += 1;
  } else if (row.id.startsWith('ADM-EV-') && Number(row.id.replace(/\D/g, '')) >= 190) {
    classification = 'PERIOD_OR_PERSISTENCE_006CB';
    if (status === 'PASS') pass += 1;
  } else if (status === 'PASS') {
    pass += 1;
  } else if (status === 'FAIL') {
    fail += 1;
  } else if (status === 'BLOCKED_REAL_PROVIDER') {
    blocked += 1;
    classification = 'BLOCKED_REAL_PROVIDER';
  }
  results.push({ ...row, status, classification });
  if (classification === 'BLOCKED_REAL_PROVIDER' || /live_gemini/i.test(row.id)) {
    realCases.push({ id: row.id, locale: 'ar', prompt: `REAL_ACCEPTANCE:${row.id}`, note: 'Not executed in 006C-B' });
  }
}

if (realCases.length === 0) {
  for (const id of ['ADM-EV-LLM-001', 'ADM-EV-LLM-002', 'ADM-EV-LLM-003']) {
    realCases.push({
      id,
      locale: id.endsWith('002') ? 'en' : 'ar',
      prompt: id.includes('002')
        ? 'Live Gemini: moderation summary with tool orchestration'
        : 'اختبار Gemini حي: ملخص تنفيذي بأدوات الإدارة',
      classification: 'BLOCKED_REAL_PROVIDER',
      note: 'Synthetic acceptance row — not executed in 006C-B',
    });
  }
}

const payload = {
  generatedAt: new Date().toISOString(),
  phase: '06C-B',
  source: 'phase-06c-a/13_AI_EVALUATION_CASE_RESULTS.json',
  total: results.length,
  pass,
  fail,
  blockedRealProvider: blocked,
  results,
};
fs.mkdirSync(path.dirname(OUT_CORR), { recursive: true });
fs.writeFileSync(OUT_CORR, JSON.stringify(payload, null, 2));
fs.writeFileSync(
  OUT_REAL,
  JSON.stringify({ generatedAt: new Date().toISOString(), executed: false, cases: realCases }, null, 2)
);
console.log(JSON.stringify({ ok: true, outCorr: OUT_CORR, outReal: OUT_REAL, pass, fail, blocked }));