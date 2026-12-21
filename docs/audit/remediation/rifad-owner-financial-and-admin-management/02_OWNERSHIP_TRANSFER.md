# Ownership transfer — policy and `khaled.admin` block

## API

`POST /api/v1/admin/enterprise/ownership/transfer`

Body: `{ targetUserId, totpToken? }`

## Why `khaled.admin` is blocked

The transfer is rejected with HTTP **403** and code **`owner_transfer_blocked`** when **all** of the following are true:

1. The **actor** has an enterprise staff row with `ownerProtected === true`.
2. The actor’s platform user record has `username === 'khaled.admin'`.

This is an explicit product guard in `server/adminEnterprise/routes.ts` so the live protected owner cannot relinquish ownership through the API (even as `super_admin`). It is **not** triggered by MFA absence alone, missing permissions alone, or an incomplete staff profile alone — though those checks still apply to other actors.

## Other gates (all actors)

| Check | Failure |
|--------|---------|
| Authenticated session | 401 |
| `staff:manage` permission | 403 |
| Actor staff role `super_admin` | 403 `forbidden` |
| MFA enabled on actor | Valid `totpToken` required (`step_up_required`) |
| Target is distinct admin user | 400 `invalid_target` / `not_admin_user` |
| Production + target `ownerProtected` | 403 `owner_protected` |

## Synthetic testing only

- Integration test `tests/integration/rifad-owner-financial-admin.test.ts` seeds a protected `khaled.admin` actor and expects `owner_transfer_blocked`.
- Successful transfers must use **synthetic** super admins without the `khaled.admin` username pairing, in isolated JSON harnesses only.
- UI panel: Admin → Enterprise → Security tab (`data-testid="ownership-transfer-panel"`), super_admin only.

## Operational note

Do **not** run ownership transfer against production `khaled.admin` or live financial resets; use isolated seeds documented in `15_ACCEPTANCE_24_SCENARIOS.md`.