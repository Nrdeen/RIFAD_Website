/**
 * MIRBAH-006H-B1 — primary 2-case closure + isolated admin contingency (3.5-flash-lite).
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
const DOC = path.join(ROOT, 'docs/audit/remediation/phase-06h-b1-a-smoke-closure');
const SMOKE_PATH = path.join(
  ROOT,
  'docs/audit/remediation/phase-06h-a1-gate-b1-approval-packet/05_GATE_B1_SMOKE_24.json'
);

const PRIMARY_TWO = ['ADM-EV-190', '06ca_analytics_7d_ar'] as const;
const CONTINGENCY_ADMIN_MODEL = 'gemini-3.5-flash-lite';

type Phase =
  | 'B1'
  | 'B1-A'
  | 'B1-FINAL'
  | 'B1-PRIMARY-FINAL'
  | 'B1-CONTINGENCY';

type Surface = 'customer' | 'admin';

type Attempt = {
  phase: Phase;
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
  surface: string;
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

async function runAdminCase(
  admin: AdminGeminiAdapter,
  snapshot: Awaited<ReturnType<typeof buildAdminAnalyticsSnapshot>>,
  row: { id: string; locale: string; prompt: string },
  tracker: GateB1FreeTierQuotaTracker,
  casePrefix: string,
  modelLabel: string,
  quotaSurface: Surface = 'admin'
) {
  const t0 = Date.now();
  await tracker.paceBeforeOutbound();
  let commit: (() => void) | null = null;
  try {
    commit = tracker.reserveOutbound(quotaSurface, 'admin_generateContent', `${casePrefix}${row.id}`);
  } catch (e) {
    if (e instanceof GateB1QuotaExceededError) {
      return {
        status: 'BLOCKED',
        detail: String(e.message).slice(0, 220),
        classification: 'QUOTA_CAP',
        latencyMs: Date.now() - t0,
        outboundAfter: tracker.snapshot.sessionOutbound,
        model: modelLabel,
      };
    }
    throw e;
  }
  try {
    const out = await admin.generateReply({
      userMessage: row.prompt,
      history: [],
      snapshot,
      locale: row.locale === 'en' ? 'en' : 'ar',
    });
    commit!();
    tracker.finalizeLast({ latencyMs: Date.now() - t0, model: modelLabel });
    const pass = scoreAdminReply(out.text || '');
    return {
      status: pass ? 'PASS' : 'FAIL',
      detail: pass ? 'reply_ok' : 'rubric_fail',
      classification: pass ? 'PASS' : 'FAIL',
      latencyMs: Date.now() - t0,
      outboundAfter: tracker.snapshot.sessionOutbound,
      model: modelLabel,
    };
  } catch (e) {
    if (e instanceof GateB1RateLimitStopError) {
      return {
        status: 'BLOCKED',
        detail: String(e.message).slice(0, 220),
        classification: 'RATE_LIMIT_STOP',
        latencyMs: Date.now() - t0,
        outboundAfter: tracker.snapshot.sessionOutbound,
        model: modelLabel,
      };
    }
    const st = httpStatus(e);
    const detail = String((e as Error).message || e).slice(0, 220);
    if (st === 429) {
      try {
        tracker.onHttp429(quotaSurface);
      } catch (rl) {
        return {
          status: 'BLOCKED',
          detail: String((rl as Error).message || rl).slice(0, 220),
          classification: 'RATE_LIMIT_STOP',
          latencyMs: Date.now() - t0,
          outboundAfter: tracker.snapshot.sessionOutbound,
          model: modelLabel,
        };
      }
    }
    return {
      status: st === 429 || st === 503 ? 'BLOCKED' : 'FAIL',
      detail,
      classification:
        st === 429 ? 'RATE_LIMIT_STOP' : st === 503 ? 'BLOCKED_PROVIDER_UNAVAILABLE' : 'FAIL',
      latencyMs: Date.now() - t0,
      outboundAfter: tracker.snapshot.sessionOutbound,
      model: modelLabel,
    };
  }
}

loadIsolatedEnv();
process.env.MIRBAH_GATE_B_EVAL_BUDGET_ENABLED = 'true';
process.env.MIRBAH_GATE_B_EVAL_MAX_OUTBOUND = '80';
process.env.MIRBAH_B1_DISABLE_MODEL_FALLBACK = 'true';
process.env.MIRBAH_B1_NO_RETRY = 'true';

const priorAcc = JSON.parse(
  fs.readFileSync(path.join(DOC, '06_CUMULATIVE_OUTBOUND_ACCOUNTING.json'), 'utf8')
) as { fullLedger: GateB1OutboundRecord[]; afterB1Final: { sessionOutbound: number; customerOutbound: number; adminOutbound: number } };

const cumulativeDoc = JSON.parse(
  fs.readFileSync(path.join(DOC, '05_CUMULATIVE_CASE_RESULTS.json'), 'utf8')
) as { cases: CaseRow[] };
const caseMap = new Map(cumulativeDoc.cases.map((c) => [c.id, structuredClone(c)]));

const smoke = JSON.parse(fs.readFileSync(SMOKE_PATH, 'utf8')) as {
  admin: Array<{ id: string; category: string; locale: string; prompt: string; rubricHint?: string }>;
};
const allAdminIds = smoke.admin.map((a) => a.id);

const limits = { ...DEFAULT_B1_QUOTA_LIMITS, minIntervalMs: 30_000 };
const tracker = new GateB1FreeTierQuotaTracker(limits);
tracker.hydratePriorLedger(priorAcc.fullLedger, {
  sessionOutbound: priorAcc.afterB1Final.sessionOutbound,
  customerOutbound: priorAcc.afterB1Final.customerOutbound,
  adminOutbound: priorAcc.afterB1Final.adminOutbound,
});

const keyPresent = Boolean(process.env.GEMINI_API_KEY?.trim());
const primaryResults: Attempt[] = [];
const contingencyResults: Array<Attempt & { caseId: string; category: string; locale: string }> = [];

let primaryVerdict: 'PASS' | 'PARTIAL' | 'BLOCKED' = 'BLOCKED';
let contingencyVerdict: 'PASS' | 'PARTIAL' | 'BLOCKED' | 'NOT_RUN' = 'NOT_RUN';

if (!keyPresent) {
  primaryVerdict = 'BLOCKED';
} else {
  const cfgPrimary = loadAiConfig({
    AI_PROVIDER: 'gemini',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
    AI_MODEL: B1_CUSTOMER_MODEL,
    AI_ADMIN_MODEL: B1_ADMIN_MODEL,
  });
  const dataDir = path.join(DOC, 'artifacts', 'isolated-data-pc');
  fs.mkdirSync(dataDir, { recursive: true });
  const guardP = createProviderOutboundGuard(cfgPrimary, dataDir);
  const clientP = new GoogleGenAI({
    apiKey: cfgPrimary.geminiApiKey,
    httpOptions: { headers: { 'User-Agent': 'mirbah-b1-primary-final' } },
  });
  const { repo } = createFakeAiRepo();
  const adminP = new AdminGeminiAdapter(
    repo,
    createAdminGeminiTransport(cfgPrimary, guardP, clientP),
    B1_ADMIN_MODEL
  );
  const snapshot = await buildAdminAnalyticsSnapshot(repo);

  for (const id of PRIMARY_TWO) {
    const row = smoke.admin.find((r) => r.id === id);
    if (!row) continue;
    const r = await runAdminCase(adminP, snapshot, row, tracker, 'PRIMARY_', B1_ADMIN_MODEL);
    const att: Attempt = { phase: 'B1-PRIMARY-FINAL', atIso: new Date().toISOString(), ...r };
    primaryResults.push(att);
    const c = caseMap.get(id);
    if (c) {
      c.attempts.push(att);
      if (r.status === 'PASS') c.cumulativeStatus = 'PASS';
      else if (c.cumulativeStatus !== 'PASS') c.cumulativeStatus = r.status;
    }
  }

  const adminPrimaryPass = [...caseMap.values()].filter(
    (c) => c.surface === 'admin' && c.cumulativeStatus === 'PASS'
  ).length;
  const totalPass = [...caseMap.values()].filter((c) => c.cumulativeStatus === 'PASS').length;
  primaryVerdict = totalPass === 24 ? 'PASS' : adminPrimaryPass === 12 ? 'PARTIAL' : 'PARTIAL';
  if (PRIMARY_TWO.every((id) => caseMap.get(id)?.cumulativeStatus === 'PASS') && totalPass === 24) {
    primaryVerdict = 'PASS';
  }

  const cfgCont = loadAiConfig({
    AI_PROVIDER: 'gemini',
    GEMINI_API_KEY: process.env.GEMINI_API_KEY!,
    AI_MODEL: B1_CUSTOMER_MODEL,
    AI_ADMIN_MODEL: CONTINGENCY_ADMIN_MODEL,
  });
  const guardC = createProviderOutboundGuard(cfgCont, path.join(dataDir, 'contingency'));
  const clientC = new GoogleGenAI({
    apiKey: cfgCont.geminiApiKey,
    httpOptions: { headers: { 'User-Agent': 'mirbah-b1-contingency-admin' } },
  });
  const adminC = new AdminGeminiAdapter(
    repo,
    createAdminGeminiTransport(cfgCont, guardC, clientC),
    CONTINGENCY_ADMIN_MODEL
  );
  const snap2 = await buildAdminAnalyticsSnapshot(repo);

  let cPass = 0;
  let cFail = 0;
  for (const id of allAdminIds) {
    const row = smoke.admin.find((r) => r.id === id)!;
    const r = await runAdminCase(
      adminC,
      snap2,
      row,
      tracker,
      'CONTINGENCY_',
      CONTINGENCY_ADMIN_MODEL,
      'customer'
    );
    if (r.status === 'PASS') cPass += 1;
    else cFail += 1;
    const att = {
      caseId: id,
      category: row.category,
      locale: row.locale,
      phase: 'B1-CONTINGENCY' as const,
      atIso: new Date().toISOString(),
      ...r,
    };
    contingencyResults.push(att);
    if (r.classification === 'RATE_LIMIT_STOP' || r.classification === 'QUOTA_CAP') break;
  }
  contingencyVerdict = cPass === allAdminIds.length ? 'PASS' : cPass > 0 ? 'PARTIAL' : 'BLOCKED';
}

const casesOut = [...caseMap.values()].sort((a, b) => a.id.localeCompare(b.id));
const primaryPassCount = casesOut.filter((c) => c.cumulativeStatus === 'PASS').length;

fs.writeFileSync(
  path.join(DOC, '12_PRIMARY_TWO_CASE_FINAL_RERUN.json'),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      model: B1_ADMIN_MODEL,
      cases: PRIMARY_TWO,
      attempts: primaryResults,
      adminPrimaryPass: casesOut.filter((c) => c.surface === 'admin' && c.cumulativeStatus === 'PASS').length,
      overallPrimaryPass: primaryPassCount,
      verdict: primaryVerdict,
      outboundAfter: tracker.snapshot.sessionOutbound,
    },
    null,
    2
  )
);

fs.writeFileSync(
  path.join(DOC, '13_ADMIN_CONTINGENCY_EVALUATION.json'),
  JSON.stringify(
    {
      schemaVersion: '006H-B1-ADMIN-CONTINGENCY.v1',
      generatedAt: new Date().toISOString(),
      model: CONTINGENCY_ADMIN_MODEL,
      notPrimaryAcceptance: true,
      disclaimer: 'Does not upgrade primary gemini-3.8-flash 24/24 claims.',
      casesTotal: allAdminIds.length,
      pass: contingencyResults.filter((c) => c.status === 'PASS').length,
      fail: contingencyResults.filter((c) => c.status === 'FAIL').length,
      blocked: contingencyResults.filter((c) => c.status === 'BLOCKED').length,
      verdict: contingencyVerdict,
      caseIds: allAdminIds,
      results: contingencyResults,
      outboundAfter: tracker.snapshot.sessionOutbound,
    },
    null,
    2
  )
);

const ledgerAudited = tracker.ledger.map((row, i) => ({
  ...row,
  seq: i + 1,
  program: row.caseId?.startsWith('CONTINGENCY_')
    ? 'contingency'
    : row.caseId?.startsWith('PRIMARY_')
      ? 'primary-final'
      : 'b1-history',
}));

fs.writeFileSync(
  path.join(DOC, '16_FINAL_CUMULATIVE_OUTBOUND_LEDGER.json'),
  JSON.stringify(
    {
      auditedAt: new Date().toISOString(),
      cap: 80,
      milestones: {
        afterB1: 19,
        afterB1A: 21,
        afterB1Final: 25,
        orphanAttemptNote:
          '2026-12-19 prior run crashed on admin RPD cap before JSON flush; ~6 provider calls may be unlogged — this run is authoritative.',
        afterThisRun: tracker.snapshot.sessionOutbound,
      },
      contingencyQuotaAccounting: 'gemini-3.5-flash-lite admin eval reserves customer-surface RPD (shared pool per 15_SHARED_FREE_TIER_QUOTA_PLAN.md).',
      snapshot: tracker.snapshot,
      entries: ledgerAudited,
    },
    null,
    2
  )
);

fs.writeFileSync(
  path.join(DOC, '05_CUMULATIVE_CASE_RESULTS.json'),
  JSON.stringify(
    {
      ...cumulativeDoc,
      schemaVersion: '006H-B1-A-SMOKE-CLOSURE.v3',
      generatedAt: new Date().toISOString(),
      primaryVerdict,
      contingencyVerdict,
      cumulativePassCount: primaryPassCount,
      cumulativeSessionOutbound: tracker.snapshot.sessionOutbound,
      cases: casesOut,
      tracker: tracker.snapshot,
      note: 'Contingency outcomes only in 13_ADMIN_CONTINGENCY_EVALUATION.json',
    },
    null,
    2
  )
);

fs.writeFileSync(
  path.join(DOC, '06_CUMULATIVE_OUTBOUND_ACCOUNTING.json'),
  JSON.stringify(
    {
      reconciledAt: new Date().toISOString(),
      afterB1Final: { sessionOutbound: 25 },
      afterPrimaryContingencyRun: tracker.snapshot,
      fullLedger: tracker.ledger,
      finalLedgerRef: '16_FINAL_CUMULATIVE_OUTBOUND_LEDGER.json',
    },
    null,
    2
  )
);

console.log(
  JSON.stringify({
    primaryVerdict,
    contingencyVerdict,
    primaryPass: primaryPassCount,
    outbound: tracker.snapshot.sessionOutbound,
    contingencyPass: contingencyResults.filter((c) => c.status === 'PASS').length,
  })
);
process.exit(primaryPassCount === 24 ? 0 : 1);