# RIFAD Phase 013A — Username login (MVP)

**Status:** Implemented and verified (JSON backend, local dev).  
**Repo root:** `C:\Users\nrdan\Desktop\saudiproje-main`  
**Scope:** Nullable unique `username`, login by username OR phone OR email, admin CLI/UI, isolated tests. Full RBAC/TOTP/audit stack deferred.

## What changed

| Area | Detail |
|------|--------|
| Data | `users.username` nullable, unique (case-insensitive on PG); JSON field parity |
| Migration | `drizzle/0015_users_username.sql` |
| Auth core | `server/auth/username.ts` — `normalizeUsername`, `resolveLoginIdentifier`, `classifyLoginIdentifierInput` |
| API | `POST /api/v1/auth/login` accepts `username`, `phone`, or `email` (mutually exclusive) |
| Serialize | `toSelfUser` includes `username` when set |
| CLI | `scripts/manage-users.ts` — `create-admin` / `set-password` with `--username`; phone optional |
| UI | `AdminLoginPortal`, `login-identifier` helper, API client login payload |
| Tests | `tests/unit/username-auth.test.ts`, `tests/integration/auth-username-login.test.ts` |

## Live provisioning (owner-authorized)

| Step | Result |
|------|--------|
| Pre-write backup | `data/backups/store.pre-khaled-admin-20261219-143430.json` |
| CLI auto-backup (create) | `data/backups/store.pre-cli-2026-12-19T11-34-58-796Z-4752.json` |
| Admin account | `khaled.admin` → user id `usr_4ddd425b`, display name خالد |
| Dev server | `APP_PORT=3002` (restarted after provision) |
| HTTP login check | `POST /api/v1/auth/login` with username — **200**, `role: admin` (see verification JSON) |

**Admin URL:** [http://127.0.0.1:3002/admin](http://127.0.0.1:3002/admin)  
**Username:** `khaled.admin`

### Password handling

Credentials were applied via `ADMIN_PASSWORD` automation (no TTY in agent). **Set the operator password interactively** after stopping the dev server:

```text
npx tsx scripts/manage-users.ts set-password --username khaled.admin
```

Do not commit or paste passwords. `.env` was not modified.

## Tests (this pass)

| Suite | Pass | Fail |
|-------|------|------|
| `username-auth.test.ts` | 5 | 0 |
| `auth-username-login.test.ts` | 1 | 0 |
| Auth regression subset (`phase2-auth-security`, `phase3-auth-harness`) | 8 | 0 |
| **Subtotal** | **14** | **0** |

Run:

```text
npm run lint:typecheck
npx tsx --test tests/unit/username-auth.test.ts tests/integration/auth-username-login.test.ts tests/unit/phase2-auth-security.test.ts tests/integration/phase3-auth-harness.test.ts
```

PostgreSQL: apply `0015` on isolated harness before PG-backed runs; JSON is the active local backend.

## Changed files

- `drizzle/0015_users_username.sql`
- `server/db/schema.ts`
- `server/auth/username.ts`
- `server/auth/accounts.ts`
- `server/auth/routes.ts`
- `server/auth/serialize.ts`
- `server/repositories/types.ts`
- `server/repositories/jsonRepository.ts`
- `server/repositories/postgresRepository.ts`
- `scripts/manage-users.ts`
- `src/lib/login-identifier.ts`
- `src/lib/api.ts`
- `src/types/marketplace.ts`
- `src/components/admin/AdminLoginPortal.tsx` (or equivalent path under `src/`)
- `src/App.tsx`
- `tests/unit/username-auth.test.ts`
- `tests/integration/auth-username-login.test.ts`

## Constraints honored

- No `.env` edits
- No commit / push / deploy
- Additive migration; existing phone/email logins preserved
- Argon2 hashing; existing CSRF, cookies, rate limits unchanged