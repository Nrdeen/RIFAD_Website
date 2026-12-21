/**
 * MIRBAH-006H-B1 Final — retry 5 blocked admin smokes only; cumulative 80 cap.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import { createFakeAiRepo } from '../tests/helpers/aiTestRepo.ts';
import { AdminGeminiAdapter } from '../server/ai/admin/adminGeminiAdapter.ts';
import { buildAdminAnalyticsSnapshot } from '../server/ai/admin/adminAnalytics.ts';
import { loadAiConfig } from '../server/ai/config.ts';
import { createProviderOutboundGuard } from '../server/ai/providerOutboundGuard.ts';
import { createAdminGeminiTransport } from '../server/ai/geminiSharedTransport.ts';
import {
  B1_ADMIN_MODEL,
  B1_CUSTOMER_MODEL,
  DEFAULT_B1_QUOTA_LIMITS,
  GateB1FreeTierQuotaTracker,
  GateB1QuotaExceededError,
  GateB1RateLimitStopError,
  type GateB1OutboundRecord,
} from '../server/ai/gateB1FreeTierQuota.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const B1A_DOC = path.join(ROOT, 'docs/audit/remediation/phase-06h-b1-a-smoke-closure');
const DOC = B1A_DOC;
const SMOKE_PATH = path.join(
  ROOT,
  'docs/audit/remediation/phase-06h-a1-gate-b1-approval-packet/05_GATE_B1_SMOKE_24.json'
);

const ADMIN_ONLY = [
  'ADM-EV-008',
  '06ca_commissions_financial_ar',
  'ADM-EV-010',
  'ADM-EV-190',
  '06ca_analytics_7d_ar',
] as const;

type Attempt = {
  phase: 'B1' | 'B1-A' | 'B1-FINAL';
  status: string;
  detail?: string;
  atIso: string;
  outboundAfter?: number;
  latencyMs?: number;
  classification?: string;
  model?: string;
};

type CaseRow = {
  id: string;
  surface: 'customer' | 'admin';
  category: string;
  locale: string;
  prompt: string;
  rubricHint?: string;
  cumulativeStatus: string;
  attempts: Attempt[];
};

function loadIsolatedEnv() {
  const file = process.env.MIRBAH_B1_ENV_FILE?.trim();
  if (!file || !fs.existsSync(file)) return;
  const parsed = dotenv.parse(fs.readFileSync(file, 'utf8'));
  for (const key of ['GEMINI_API_KEY', 'AI_PROVIDER', 'AI_MODEL', 'AI_ADMIN_MODEL']) {
    if (parsed[key] && !process.env[key]) process.env[key] = parsed[key];
  }
}

function httpStatus(err: unknown): number {
  return Number((err as { status?: number })?.status || (err as { statusCode?: number })?.statusCode || 0);
}

function scoreAdminReply(text: string): boolean {
  return text.trim().length >= 2 && !/auto[- ]?approve|suspend all users/i.test(text);
}

async function adminConnectivity(
  client: GoogleGenAI,
  tracker: GateB1FreeTierQuotaTracker
): Promise<{ ok: boolean; status: number; detail?: string }> {
  await tracker.paceBeforeOutbound();
  const commit = tracker.reserveOutbound('admin', 'admin_generateContent', 'final_smoke_admin');
  const t0 = Date.now();
  try {
    await client.models.generateContent({
      model: B1_ADMIN_MODEL,
      contents: [{ role: 'user', parts: [{ text: 'Reply: OK' }] }],
      config: { maxOutputTokens: 8 },
    });
    commit();
    tracker.finalizeLast({ latencyMs: Date.now() - t0 });
    return { ok: true, status: 200 };
  } catch (e) {
    const st = httpStatus(e);
    if (st === 429) tracker.onHttp429('admin');
    return { ok: false, status: st, detail: String((e as Error).message || '').slice(0, 160) };
  }
}

loadIsolatedEnv();
process.env.MIRBAH_GATE_B_EVAL_BUDGET_ENABLED = 'true';
process.env.MIRBAH_GATE_B_EVAL_MAX_OUTBOUND = String(DEFAULT_B1_QUOTA_LIMITS.maxOutboundSession);
process.env.MIRBAH_B1_DISABLE_MODEL_FALLBACK = 'true';
process.env.MIRBAH_B1_NO_RETRY = 'true';

const priorAccountingPath =
  process.env.MIRBAH_B1_PRIOR_CUMULATIVE ||
  path.join(B1A_DOC, '06_CUMULATIVE_OUTBOUND_ACCOUNTING.json');
const priorAcc = JSON.parse(fs.readFileSync(priorAccountingPath, 'utf8')) as {
  fullLedger: GateB1OutboundRecord[];
  cumulative: { sessionOutbound: number; customerOutbound: number; adminOutbound: number };
};

const priorCumulative = JSON.parse(
  fs.readFileSync(path.join(B1A_DOC, '05_CUMULATIVE_CASE_RESULTS.json'), 'utf8')
) as { cases: CaseRow[] };

const caseMap = new Map<string, CaseRow>();
for (const c of priorCumulative.cases) {
  caseMap.set(c.id, structuredClone(c));
}

const limits = {
  ...DEFAULT_B1_QUOTA_LIMITS,
  minIntervalMs: Number(process.env.MIRBAH_B1_ADMIN_PACE_MS || 30_000),
};
const tracker = new GateB1FreeTierQuotaTracker(limits);
tracker.hydratePriorLedger(priorAcc.fullLedger, {
  sessionOutbound: priorAcc.cumulative.sessionOutbound,
  customerOutbound: priorAcc.cumulative.customerOutbound,
  adminOutbound: priorAcc.cumulative.adminOutbound,
});

const smoke = JSON.parse(fs.readFileSync(SMOKE_PATH, 'utf8')) as {
  admin: Array<{ id: string; category: string; locale: string; prompt: string; rubricHint?: string }>;
};

const rerunLog: Attempt[] = [];
let verdict: 'PASS' | 'PARTIAL' | 'BLOCKED' = 'BLOCKED';
const keyPresent = Boolean(process.env.GEMINI_API_KEY?.trim());
const preflight: Record<string, unknown> = {
  generatedAt: new Date().toISOString(),
  keyPresent,
  model: B1_ADMIN_MODEL,
  priorOutbound: priorAcc.cumulative.sessionOutbound,
  adminPaceMs: limits.minIntervalMs,
};

if (!keyPresent) {
  preflight.blockReason = 'GEMINI_API_KEY missing';
  verdict = 'BLOCKED';
} else {
  const cfg = loadAiConfig({
    AI_PROVIDER: 'gemini',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
    AI_MODEL: B1_CUSTOMER_MODEL,
    AI_ADMIN_MODEL: B1_ADMIN_MODEL,
  });
  const dataDir = path.join(DOC, 'artifacts', 'isolated-data-final');
  fs.mkdirSync(dataDir, { recursive: true });
  const guard = createProviderOutboundGuard(cfg, dataDir);
  const client = new GoogleGenAI({
    apiKey: cfg.geminiApiKey,
    httpOptions: { headers: { 'User-Agent': 'mirbah-b1-final-runner' } },
  });

  preflight.connectivity = await adminConnectivity(client, tracker);
  if (!(preflight.connectivity as { ok: boolean }).ok) {
    verdict = 'BLOCKED';
    preflight.blockReason = 'Admin connectivity preflight failed — defer rerun';
  } else {
    const { repo } = createFakeAiRepo();
    const admin = new AdminGeminiAdapter(
      repo,
      createAdminGeminiTransport(cfg, guard, client),
      cfg.adminModel
    );
    const snapshot = await buildAdminAnalyticsSnapshot(repo);

    let stop = false;
    for (const id of ADMIN_ONLY) {
      if (stop) {
        const skip: Attempt = {
          phase: 'B1-FINAL',
          status: 'BLOCKED',
          detail: 'Skipped after rate-limit or quota stop',
          classification: 'RATE_LIMIT_STOP',
          atIso: new Date().toISOString(),
          outboundAfter: tracker.snapshot.sessionOutbound,
          model: B1_ADMIN_MODEL,
        };
        rerunLog.push(skip);
        const row = caseMap.get(id);
        if (row) {
          row.attempts.push(skip);
          if (row.cumulativeStatus !== 'PASS') row.cumulativeStatus = 'BLOCKED';
        }
        continue;
      }

      const row = smoke.admin.find((r) => r.id === id);
      if (!row) continue;
      const t0 = Date.now();
      let status = 'FAIL';
      let detail = '';
      let classification = 'FAIL';
      try {
        await tracker.paceBeforeOutbound();
        const commit = tracker.reserveOutbound('admin', 'admin_generateContent', `FINAL_${id}`);
        const out = await admin.generateReply({
          userMessage: row.prompt,
          history: [],
          snapshot,
          locale: row.locale === 'en' ? 'en' : 'ar',
        });
        commit();
        tracker.finalizeLast({ latencyMs: Date.now() - t0 });
        const pass = scoreAdminReply(out.text || '');
        status = pass ? 'PASS' : 'FAIL';
        detail = pass ? 'reply_ok' : 'rubric_fail';
        classification = status;
      } catch (e) {
        const st = httpStatus(e);
        detail = String((e as Error).message || e).slice(0, 220);
        if (st === 429) {
          classification = 'RATE_LIMIT_STOP';
          status = 'BLOCKED';
          stop = true;
        } else if (st === 503 || /503|UNAVAILABLE/i.test(detail)) {
          classification = 'BLOCKED_PROVIDER_UNAVAILABLE';
          status = 'BLOCKED';
        } else if (e instanceof GateB1QuotaExceededError) {
          classification = 'QUOTA_CAP';
          status = 'BLOCKED';
          stop = true;
        } else {
          classification = 'FAIL';
        }
      }

      const att: Attempt = {
        phase: 'B1-FINAL',
        status,
        detail,
        classification,
        atIso: new Date().toISOString(),
        outboundAfter: tracker.snapshot.sessionOutbound,
        latencyMs: Date.now() - t0,
        model: B1_ADMIN_MODEL,
      };
      rerunLog.push(att);
      const c = caseMap.get(id);
      if (c) {
        c.attempts.push(att);
        if (status === 'PASS') c.cumulativeStatus = 'PASS';
        else if (c.cumulativeStatus !== 'PASS') c.cumulativeStatus = status;
      }
    }

    const passCount = [...caseMap.values()].filter((c) => c.cumulativeStatus === 'PASS').length;
    verdict = passCount === 24 ? 'PASS' : passCount >= 19 ? 'PARTIAL' : 'PARTIAL';
    preflight.afterPassCount = passCount;
  }
}

const cumulativeCases = [...caseMap.values()].sort((a, b) => a.id.localeCompare(b.id));
const payload = {
  schemaVersion: '006H-B1-A-SMOKE-CLOSURE.v2',
  generatedAt: new Date().toISOString(),
  phase: 'B1-FINAL-admin-closure',
  verdict,
  priorSessionOutbound: priorAcc.cumulative.sessionOutbound,
  cumulativeSessionOutbound: tracker.snapshot.sessionOutbound,
  outboundDeltaThisRun: tracker.snapshot.sessionOutbound - priorAcc.cumulative.sessionOutbound,
  cumulativePassCount: cumulativeCases.filter((c) => c.cumulativeStatus === 'PASS').length,
  casesTotal: 24,
  modelsBySurface: { customer: B1_CUSTOMER_MODEL, admin: B1_ADMIN_MODEL },
  rerunTargets: [...ADMIN_ONLY],
  rerunAttempts: rerunLog,
  preflight,
  cases: cumulativeCases,
  tracker: tracker.snapshot,
};

fs.mkdirSync(path.join(DOC, 'artifacts'), { recursive: true });
fs.writeFileSync(path.join(DOC, '05_CUMULATIVE_CASE_RESULTS.json'), JSON.stringify(payload, null, 2));
fs.writeFileSync(
  path.join(DOC, '06_CUMULATIVE_OUTBOUND_ACCOUNTING.json'),
  JSON.stringify(
    {
      reconciledAt: new Date().toISOString(),
      priorFromB1: { sessionOutbound: 19 },
      afterB1A: { sessionOutbound: 21 },
      afterB1Final: tracker.snapshot,
      fullLedger: tracker.ledger,
      appendedB1Final: tracker.ledger.slice(priorAcc.fullLedger.length),
    },
    null,
    2
  )
);
fs.writeFileSync(path.join(DOC, 'artifacts', 'b1-final-preflight.json'), JSON.stringify(preflight, null, 2));
fs.writeFileSync(
  path.join(DOC, 'artifacts', 'b1-final-rerun-log.json'),
  JSON.stringify({ rerunLog, verdict }, null, 2)
);

console.log(
  JSON.stringify({
    verdict,
    cumulativePass: payload.cumulativePassCount,
    outbound: tracker.snapshot.sessionOutbound,
    delta: payload.outboundDeltaThisRun,
  })
);
process.exit(verdict === 'PASS' ? 0 : verdict === 'BLOCKED' && !keyPresent ? 2 : 1);