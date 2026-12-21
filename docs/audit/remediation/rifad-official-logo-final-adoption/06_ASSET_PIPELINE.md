# 06 — Asset pipeline

**Promote unified lockup → official (idempotent):**

```bash
python scripts/rifad-official-logo-final-adopt.py
```

Writes horizontal `rifad-official-logo-{128,256,384,512,640}.{png,webp}`, symbol masters, favicons, and `MASTER_CHECKSUM.json`.

Optional Node twin (requires `sharp`): `node scripts/rifad-official-logo-final-adopt.mjs`

**Evidence:**

```bash
set APP_BASE_URL=http://127.0.0.1:3002
node scripts/rifad-official-logo-final-evidence.mjs
node --import tsx scripts/rifad-official-logo-mock-samples.mjs
```