# المرحلة 04 — دليل PG17 المعزول

مرجع أساسي: `docs/audit/remediation/phase-03c/09_PHASE_03C_ISOLATED_PG_HARNESS_GUIDE_AR.md`.

## استخدام مع اختبارات المال

1. `node scripts/pg17-isolated-harness.mjs init`
2. `node scripts/pg17-isolated-harness.mjs start`
3. صدّر `MIRBAH_HARNESS_MANIFEST` أو ضع `harness-manifest.json` تحت `phase-03c`.
4. طبّق migrations ثم:

```powershell
$env:STORAGE_BACKEND='postgres'
$env:DATABASE_URL='<from harness env file>'
npm test
```

اختبار `phase3-postgres.test.ts` يتحقق من **SEC-RATE-01** عبر مثيلين من `RateLimiter` على مخزن Postgres مشترك.

## تدريب كامل

`node scripts/run-phase03c-rehearsal.mjs` — **PASS** بعد Phase 04 (`phase03c-rehearsal-regression.json`).