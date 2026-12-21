# Phase 06 — Supply chain review

## npm audit

| Report | Path |
| --- | --- |
| Before (full) | `11_PHASE_06_NPM_AUDIT_BEFORE.json` |
| After (full) | `12_PHASE_06_NPM_AUDIT_AFTER.json` |
| Prod after | `npm audit --omit=dev` → **0 vulnerabilities** |

**Not used:** `npm audit fix --force` (would downgrade `drizzle-kit` per npm advisory).

## SBOM

`artifacts/sbom-prod.cdx.json` — CycloneDX via `npm sbom --sbom-format cyclonedx --omit dev`.

## npm ci

Validated in `%TEMP%\mirbah-npm-ci-phase06` — clean install from lockfile only.