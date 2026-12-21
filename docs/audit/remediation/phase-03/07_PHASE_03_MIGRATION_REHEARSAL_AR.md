# Phase 03 — تدريب ترحيل ومصالحة

**الحالة: BLOCKED** — لا اتصال PostgreSQL على بيئة التنفيذ.

## الخطوات الموصى بها (على قاعدة معزولة)

1. `npm run db:up`
2. `npx tsx scripts/run-drizzle-migrate.ts --apply`
3. `npx tsx scripts/migrate-json-to-pg.ts --dry-run` مع `--json-path` لملف **تركيبي** فقط
4. `npx tsx scripts/verify-pg-migration.ts` بعد بذرة تركيبية

لا تستخدم `data/store.json` الحي كمصدر في هذه المرحلة.