# دليل غلاف PostgreSQL 17 المعزول (03B)

## المتطلبات

- Windows + PostgreSQL 17 مثبت تحت `C:\Program Files\PostgreSQL\17\bin`
- خدمة `postgresql-x64-17` **متوقفة** (لا تُستخدم مجموعة بيانات الخدمة)
- **لا** تعديل PATH الدائم ولا `.env` الجذر

## الأوامر

```text
node scripts/pg17-isolated-harness.mjs preflight
node scripts/pg17-isolated-harness.mjs init
node scripts/pg17-isolated-harness.mjs status
node scripts/pg17-isolated-harness.mjs stop
node scripts/pg17-isolated-harness.mjs cleanup
```

بعد `init`: مسار ملف البيئة في `harness-manifest.json` → حمّله لجلسة PowerShell ثم:

```text
npx tsx scripts/run-drizzle-migrate.ts --apply
node scripts/run-phase03b-rehearsal.mjs
```

## المخرجات

- `docs/audit/remediation/phase-03b/harness-manifest.json` — بدون كلمات مرور (إشارة إلى ملف env فقط)
- مجلد `%TEMP%\mirbah-pg17-*` — مجموعة البيانات + السجلات

## الإغلاق

```text
node scripts/pg17-isolated-harness.mjs cleanup
```