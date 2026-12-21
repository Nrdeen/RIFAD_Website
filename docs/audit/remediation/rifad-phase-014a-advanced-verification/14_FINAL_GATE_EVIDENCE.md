# Final gate evidence

```text
npm test          → 261 pass, 0 fail
npm run typecheck → PASS
npm run lint      → PASS (0 warnings)
npm run build     → PASS
npm audit --omit=dev → 0 vulnerabilities

node scripts/run-rifad-014a-a11y-only.mjs → 10_A11Y_BEFORE_AFTER_MATRIX.json
node scripts/rifad-014a-load-tiers.mjs     → 11_LOAD_TIER_MEASUREMENTS.json
```

Isolated PG: `rifad-014a-pg-concurrency.test.ts` when `MIRBAH_PG_ISOLATED_ENV` / credentials present.