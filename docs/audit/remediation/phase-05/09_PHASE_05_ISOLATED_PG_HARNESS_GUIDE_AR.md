# دليل harness Postgres المعزول — حصص AI (المرحلة 05)

1. شغّل Postgres معزولًا (`scripts/pg17-isolated-harness.mjs` أو `npm run db:up`).
2. طبّق migrations (`scripts/run-drizzle-migrate.ts`).
3. صدّر:

```powershell
$env:PGHOST="127.0.0.1"
$env:PGPORT="5432"
$env:PGDATABASE="mirbah"
$env:PGUSER="mirbah"
$env:PGPASSWORD="<من harness>"
$env:STORAGE_BACKEND="postgres"
$env:RATE_LIMIT_BACKEND="postgres"
```

4. نفّذ:

```bash
npm test -- tests/integration/sec-ai-phase05.test.ts
```

اختبار `SEC-AI-01 postgres shared ai daily quota` يجب أن ينجح بدون skip.