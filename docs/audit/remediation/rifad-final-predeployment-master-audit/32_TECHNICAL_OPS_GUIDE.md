# 32 — Technical operations guide (owner §32)

## Local preview

```powershell
cd C:\Users\nrdan\Desktop\saudiproje-main
$env:STORAGE_BACKEND='json'
$env:PORT='3002'; $env:APP_PORT='3002'; $env:SERVE_FRONTEND='true'
npm run dev
```

Health: `GET http://127.0.0.1:3002/api/v1/live` → `{"ok":true,...}`

**Important:** After pulling API route changes, restart preview — do not rely on weeks-old Node processes.

## Verification commands

```powershell
npm test
npm run lint
npm run build
npx tsx scripts/rifad-predeploy-journey-smoke.ts
```

## PostgreSQL (isolated only)

- Do **not** run `dev-postgres.ts` for acceptance.
- Harness: port **15433** via `tests/helpers/register-isolated-pg.ts`
- Apply migrations **0016, 0019, 0020, 0021** in tests as documented in `14_POSTGRES_MIGRATIONS.md`

## Production posture (read-only checklist)

- `STORAGE_BACKEND=postgres` + reachable DB
- `dist/` present for static frontend
- Secrets via host env — **never** commit `.env`
- Financial authority: admin commission/subscription APIs, not CMS copy

## Rollback

See `04_ROLLBACK_SNAPSHOT.md` and per-feature rollback folders under `rollback-snapshots/`.