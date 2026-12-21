# المرحلة 04A — دليل PG17 المعزول

مرجع: `docs/audit/remediation/phase-03c/09_PHASE_03C_ISOLATED_PG_HARNESS_GUIDE_AR.md`.

## إغلاق الاختبارات المتخطاة (0 skip مطلوب)

```powershell
node scripts/pg17-isolated-harness.mjs status
# إن لم يكن running:
node scripts/pg17-isolated-harness.mjs start
$env:DATABASE_URL='<من ملف mirbah-pg-isolated.env>'
npm test
```

يُشغّل `tests/integration/phase3-postgres.test.ts` (SEC-RATE-01 عبر مثيلين RateLimiter + اكتشاف الجداول).

## تدريب 03C بعد تعديلات المال

```powershell
node scripts/run-phase03c-rehearsal.mjs
```

الناتج: `docs/audit/remediation/phase-04a/phase04a-rehearsal-regression.json` (نسخة هذه المرحلة).