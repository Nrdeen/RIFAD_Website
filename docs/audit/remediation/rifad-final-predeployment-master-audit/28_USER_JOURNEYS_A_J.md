# 28 — User journeys A–J (owner §29)

**Method:** Read-only HTTP smoke on http://127.0.0.1:3002 after dev restart (current tree).  
**Evidence:** `evidence/journeys-smoke-20261221.json`  
**Script:** `npx tsx scripts/rifad-predeploy-journey-smoke.ts`

| Journey | Label | Verdict | Notes |
|---------|--------|---------|--------|
| A | Public home + `/api/v1/live` | **PASS** | 200 |
| B | Public `/api/v1/subscription-plans` | **PASS** | Was 404 on stale preview; **fixed by restart** — see `31_DEFECT_REGISTER.md` |
| C | Public CMS `/api/v1/cms/public` | **PASS** | 200 |
| D | `/login` SPA shell | **PASS** | 200 |
| E | `/profile` | **PASS** | 200 (Account Center lazy load verified in integration tests) |
| F | `/account/overview` | **PASS** | 200 |
| G | `/nasl-secure-admin/overview` | **PASS** | 200 shell |
| H | `/nasl-secure-admin/admin-access` | **PASS** | 200 shell |
| I | `/nasl-secure-admin/commissions` | **PASS** | 200 shell |
| J | `/nasl-secure-admin/subscription-plans` | **PASS** | 200 shell |

**Authenticated browser journeys** (admin financial UI AR/EN): reuse  
`docs/audit/remediation/rifad-owner-financial-and-admin-management/evidence/browser/screenshots/`  
(synthetic isolated Playwright; not live data).