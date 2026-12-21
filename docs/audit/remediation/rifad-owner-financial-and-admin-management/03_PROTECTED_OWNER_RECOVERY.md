# Protected owner (`khaled.admin`) — recovery without source edits

## What “protected” means

Enterprise staff row: `ownerProtected: true` on the live owner account. API **ownership transfer** is hard-blocked when the actor is both `ownerProtected` and `username === 'khaled.admin'` (`owner_transfer_blocked`). This is intentional; it is not fixed by MFA or RBAC changes alone.

## Recovery / succession (operational, not in-app transfer)

1. **Verify identity** out of band (existing owner policy).
2. **Provision a synthetic super_admin in isolated/staging** first; run MFA + transfer tests there (`02_OWNERSHIP_TRANSFER.md`).
3. **Production succession** (human-only):
   - Database or controlled ops: clear or relocate `ownerProtected` only after owner approval.
   - Or assign a new protected owner via direct store/DB update — **never** via the blocked API as `khaled.admin`.
4. **MFA step-up** still applies on transfer for any non-blocked super_admin actor.
5. **Audit**: `ownership.transfer` and `staff.*` events in enterprise audit log; retain last-owner record in audit payload (`fromUserId` / `toUserId`).
6. **Last-owner safeguard**: at least one `ownerProtected` staff row must remain after any succession (validate in ops checklist).

## Verification (synthetic only)

- `tests/integration/rifad-owner-financial-admin.test.ts` — `khaled.admin` blocked.
- Successful transfer: synthetic super_admin without the `khaled.admin` username pair, isolated JSON harness.

**Do not** execute transfer or password reset against live `khaled.admin` in acceptance runs.