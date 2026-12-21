# TASK 3 — Account Center verification

**Actor:** synthetic demo admin (`0598880103`, isolated JSON store). **Not** `khaled.admin` (credentials unchanged).

## Inventory (sidebar)

From `src/components/accountCenter/config/routes.ts`: overview, profile, messages, favorites; selling group (halali, seller, reports); subscription, dues; notifications, settings — role-gated via `allowedRoles`.

## Browser matrix

Script: `npx tsx scripts/rifad-account-center-verify.ts`  
Evidence: `evidence/account-center-route-matrix.json`

All listed paths rendered `.account-center-root` with non-empty main heading (2026-12-21).

## Verdict

**PASS** for demo admin on `:3002`. Owner `khaled.admin` username path not re-authenticated (no credential use).