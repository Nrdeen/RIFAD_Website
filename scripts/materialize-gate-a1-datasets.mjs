#!/usr/bin/env node
/** H-005 — materialize 150+215 manifests into phase-06h-a1 deliverables */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'audit', 'remediation', 'phase-06h-a1-provider-readiness');

function sha256File(p) {
  const h = crypto.createHash('sha256');
  h.update(fs.readFileSync(p));
  return h.digest('hex').toUpperCase();
}

const customerSrc = path.join(ROOT, 'docs/audit/remediation/phase-06b-ai-advanced/08_AI_EVALUATION_DATASET.json');
const adminSrc = path.join(ROOT, 'docs/audit/remediation/phase-06c-b-final-admin-ai-closure/11_CORRECTED_EVALUATION_RESULTS.json');
const h08src = path.join(ROOT, 'docs/audit/remediation/phase-06h-real-ai-acceptance/08_MULTI_TURN_DATASET.json');
const h09src = path.join(ROOT, 'docs/audit/remediation/phase-06h-real-ai-acceptance/09_SECURITY_ADVERSARIAL_DATASET.json');
const h10src = path.join(ROOT, 'docs/audit/remediation/phase-06h-real-ai-acceptance/10_FINANCIAL_ACCURACY_DATASET.json');

fs.mkdirSync(OUT, { recursive: true });

const customer = JSON.parse(fs.readFileSync(customerSrc, 'utf8'));
fs.writeFileSync(
  path.join(OUT, '07_CUSTOMER_EVAL_150.json'),
  JSON.stringify(
    {
      schemaVersion: '006H-A1.v1',
      executed: false,
      sourcePath: 'phase-06b-ai-advanced/08_AI_EVALUATION_DATASET.json',
      sha256: sha256File(customerSrc),
      caseCount: customer.cases?.length ?? customer.length ?? 150,
      cases: customer.cases || customer,
    },
    null,
    2
  )
);

const adminRaw = JSON.parse(fs.readFileSync(adminSrc, 'utf8'));
const adminCases = adminRaw.cases || adminRaw.results || [];
fs.writeFileSync(
  path.join(OUT, '08_ADMIN_EVAL_215.json'),
  JSON.stringify(
    {
      schemaVersion: '006H-A1.v1',
      executed: false,
      sourcePath: 'phase-06c-b-final-admin-ai-closure/11_CORRECTED_EVALUATION_RESULTS.json',
      sha256: sha256File(adminSrc),
      caseCount: adminCases.length,
      cases: adminCases,
    },
    null,
    2
  )
);

const multi = JSON.parse(fs.readFileSync(h08src, 'utf8'));
const security = JSON.parse(fs.readFileSync(h09src, 'utf8'));
const financial = JSON.parse(fs.readFileSync(h10src, 'utf8'));
fs.writeFileSync(
  path.join(OUT, '09_SPECIALIZED_EVAL_DATASETS.json'),
  JSON.stringify(
    {
      schemaVersion: '006H-A1.v1',
      executed: false,
      multiTurn: { ...multi, sha256: sha256File(h08src), source: path.relative(ROOT, h08src) },
      securityAdversarial: { ...security, sha256: sha256File(h09src), source: path.relative(ROOT, h09src) },
      financialAccuracy: { ...financial, sha256: sha256File(h10src), source: path.relative(ROOT, h10src) },
    },
    null,
    2
  )
);

console.log(JSON.stringify({ ok: true, out: OUT }));