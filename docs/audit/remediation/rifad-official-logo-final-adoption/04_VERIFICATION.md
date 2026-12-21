# 04 — Verification

## Automated captures (`:3002`)

Script: `node scripts/rifad-official-logo-final-evidence.mjs`  
Output: `screenshots/capture-log.json`

Checks per viewport (390, 1280, 1440, 1920) × AR/EN:

- `dupTitle === 0` (no `.souq-brand-title` in header)
- `stretched === false` (rendered box respects natural aspect)
- Footer unified mark without adjacent wordmark node

**Before reference:** `docs/audit/remediation/rifad-logo-unified-visual-trial/screenshots/unified-header-*` (trial pass set).

**After:** `screenshots/after-header-*`, `after-footer-*`, `after-auth-ar.png`

## Synthetic samples (no live data)

- `samples/newsletter-mock-ar.html`
- `samples/report-mock-ar.pdf`

## Quality gates

| Gate | Result |
|------|--------|
| `npm run lint:typecheck` | Pass |
| `npm test` | **275 / 275** |
| `npm run build` | Pass |
| Asset promotion | `MASTER_CHECKSUM.json` |

## Console / network

Evidence run: no blocked brand asset 404 on homepage/auth loads (official paths under `/assets/brand/`).