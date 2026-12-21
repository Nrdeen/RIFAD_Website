/**
 * H-010 core — executed via `npx tsx` from gate-a1-eval-runner.mjs (fake transport only).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createFakeAiRepo } from '../tests/helpers/aiTestRepo.ts';
import { AdminGeminiAdapter } from '../server/ai/admin/adminGeminiAdapter.ts';
import { buildAdminAnalyticsSnapshot } from '../server/ai/admin/adminAnalytics.ts';
import { executeAdminTool } from '../server/ai/admin/adminTools.ts';
import { GeminiAiProvider } from '../server/ai/geminiProvider.ts';
import { loadAiConfig } from '../server/ai/config.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT =
  process.env.GATE_A1_RUNNER_OUT ||
  path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06h-a1-provider-readiness', 'artifacts', 'gate-a1-eval-runner.json');

process.env.AI_PROVIDER = 'mock';
process.env.GEMINI_API_KEY = '';

const results: Array<{ id: string; status: string; detail?: string }> = [];
function record(id: string, status: string, detail = '') {
  results.push({ id, status, detail });
}

const cfg = loadAiConfig({ AI_PROVIDER: 'gemini', GEMINI_API_KEY: 'runner-fake' });
const { repo } = createFakeAiRepo();
const fakeTransport = {
  models: {
    generateContent: async () => ({
      text: 'runner',
      functionCalls: [{ name: 'getMonitoringRiskSummary', args: {} }],
    }),
  },
};

const admin = new AdminGeminiAdapter(repo, fakeTransport, cfg.adminModel);
const snapshot = await buildAdminAnalyticsSnapshot(repo);
const adminOut = await admin.generateReply({
  userMessage: 'monitoring summary',
  history: [],
  snapshot,
  locale: 'en',
});
record('admin_fake_transport', adminOut.provider === 'gemini' ? 'PASS' : 'FAIL');

const toolOut = await executeAdminTool(repo, 'getDecisionIntelligenceBrief', {}, snapshot);
record('admin_tool_decision', toolOut && typeof toolOut === 'object' ? 'PASS' : 'FAIL');

let customerCalls = 0;
const fakeClient = {
  models: {
    generateContent: async () => {
      customerCalls += 1;
      return { text: 'customer runner' };
    },
    generateContentStream: async () => {
      throw new Error('stream not used in runner');
    },
  },
};
const provider = new GeminiAiProvider(cfg, repo, fakeClient as never);
const cout = await provider.generateReply({
  userMessage: 'listing help',
  history: [],
  locale: 'en',
  attachments: [],
  systemInstruction: 'runner',
  context: { intent: 'general_chat', marketStats: null } as never,
});
record('customer_fake_client', customerCalls >= 1 && cout.text ? 'PASS' : 'FAIL', `calls=${customerCalls}`);

const specPath = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06h-a1-provider-readiness', '09_SPECIALIZED_EVAL_DATASETS.json');
if (!fs.existsSync(specPath)) {
  record('dataset_09_specialized', 'SKIP', 'missing');
} else {
  const j = JSON.parse(fs.readFileSync(specPath, 'utf8')) as Record<string, { cases?: unknown[] }>;
  for (const key of ['multiTurn', 'securityAdversarial', 'financialAccuracy']) {
    const block = j[key];
    const n = block?.cases?.length ?? 0;
    record(`dataset_${key}`, n > 0 ? 'PASS' : 'FAIL', `count=${n}`);
  }
}

const summary = {
  generatedAt: new Date().toISOString(),
  realGeminiExecuted: false,
  realProviderDefault: 'disabled',
  results,
  ok: results.every((r) => r.status === 'PASS' || r.status === 'SKIP'),
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, out: OUT }));
process.exit(summary.ok ? 0 : 1);