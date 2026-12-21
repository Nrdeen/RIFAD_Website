# دليل غلاف PG المعزول — 03C

ثنائيات: `C:\Program Files\PostgreSQL\17\bin` (ليست في PATH).  
الخدمة `postgresql-x64-17`: يجب أن تبقى **متوقفة**.

## المنفذ

`scripts/pg17-isolated-harness.mjs` يختار أول منفذ حر على `127.0.0.1` في النطاق 15432–15599 (ليس افتراضاً أعمى لـ 15432 إن كان مشغولاً).

## أوامر

```text
node scripts/pg17-isolated-harness.mjs preflight
node scripts/pg17-isolated-harness.mjs init
node scripts/pg17-isolated-harness.mjs status
node scripts/run-phase03c-rehearsal.mjs
node scripts/pg17-isolated-harness.mjs stop
node scripts/pg17-isolated-harness.mjs cleanup
```

Manifest افتراضي: `docs/audit/remediation/phase-03c/harness-manifest.json` (أو legacy `phase-03b`).  
تجاوز: `MIRBAH_HARNESS_DOC_DIR`, `MIRBAH_HARNESS_MANIFEST`.

أسرار الاعتماد: ملف env مؤقت فقط (`mirbah-pg-isolated.env`) — لا يُنسخ إلى `.env` الجذر.