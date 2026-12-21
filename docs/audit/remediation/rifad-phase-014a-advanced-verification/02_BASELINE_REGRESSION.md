# Baseline regression

| Gate | Before (013B-A) | After (014A) |
|------|-----------------|--------------|
| `npm test` | 248 pass | **261 pass** |
| typecheck | PASS | PASS |
| eslint `scripts/**/*.mjs` | 11 warnings | **0 warnings** |
| `npm run build` | PASS | PASS |
| `npm audit --omit=dev` | 0 vulns | 0 vulns |

New tests: `rifad-014a-adversarial-enterprise.test.ts`, `rifad-014a-pg-concurrency.test.ts`.