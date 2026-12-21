# 31 — Defect register & fixes (owner §32 priority)

| ID | Severity | Finding | Fix / disposition |
|----|----------|---------|-------------------|
| DEF-001 | Medium | Stale :3002 process served SPA without latest API routes (`/api/v1/subscription-plans` → 404) | **Fixed** — restarted `npm run dev` on 3002 with `STORAGE_BACKEND=json`; journey B PASS |
| DEF-002 | Low | npm audit: 4× moderate (dev `drizzle-kit` / esbuild chain) | **Accepted** — no forced major upgrade; see `21_NPM_AUDIT_CLASSIFICATION.md` |
| DEF-003 | Info | Vite build chunk >500kB warning | **Accepted** — known admin bundle; no release blocker |
| DEF-004 | Info | Windows `ENOTEMPTY` harness flake (historical) | **Monitor** — not seen in 358 run |

No application source defects required code changes in this predeploy pass.