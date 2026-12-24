# 74 — Admin username login restoration

**Status:** Patch built and verified locally. **Not verified on `rifadksa.com` until owner deploys.**

## Owner-reported symptom

After **Patch 73** (admin Turnstile OK on `/nasl-secure-admin`), the admin portal still presented **public-style sign-in** (mobile / email tabs, intl phone, combined email-or-username field) instead of **administrator username** login expected for accounts such as **`khaled.admin`** (spelling unchanged in bootstrap constants).

## Root cause

1. **UI:** `AdminLoginPortal` was aligned with public `AuthView` (phone/email segmented control + `classifyLoginIdentifierInput`), so operators were pushed toward phone/email even when usernames were configured.
2. **API contract:** Public `handleLogin` in `App.tsx` called `POST /api/v1/auth/login` without an admin-portal context, so non-admin accounts could obtain a session and then hit the “no admin access” panel instead of a generic credential failure at login.

Backend already supported `username` on `/login` via `resolveLoginIdentifier` → `findUserByUsername`; the gap was **admin-only UI** plus **server-side admin-portal gate**.

## Fix (summary)

| Layer | Change |
| --- | --- |
| `AdminLoginPortal.tsx` | Username (`اسم المستخدم`) + password (+ visibility toggle) + Turnstile + submit only; AR/EN copy; Patch 73 Turnstile bootstrap unchanged |
| `App.tsx` | `handleAdminPortalLogin` → `api.login({ …, loginContext: 'admin_portal' })` |
| `api.ts` | Optional `loginContext: 'admin_portal'` on login payload |
| `username.ts` | `resolveAdminPortalLoginIdentifier` — username field only; rejects email/phone on same request |
| `routes.ts` | When `loginContext === 'admin_portal'` (or `adminPortal: true`): username-only resolution; after valid password, **`user.role !== 'admin'` → 401** with `GENERIC_USERNAME_LOGIN_ERROR` (no session, no enumeration) |

**Unchanged:** public `/login` and register, Google/Facebook gating, Brevo, Gemini, CMS, DB, prod `.env`, media, owner account `khaled.admin` (not reset/renamed/recreated).

## Patch file manifest

Paths relative to `/opt/rifad` after unzip:

| Path | Role |
| --- | --- |
| `dist/**` | Rebuilt Vite bundle (admin portal UI + `handleAdminPortalLogin`) |
| `src/App.tsx` | Admin portal login handler |
| `src/components/admin/AdminLoginPortal.tsx` | Username-only admin form |
| `src/lib/api.ts` | `loginContext` typing |
| `server/auth/username.ts` | Admin portal identifier resolver |
| `server/auth/routes.ts` | Admin portal login gate |
| `PATCH_74_DEPLOY.md` | Short overlay notes inside zip |

## Production patch artifact

| Field | Value |
| --- | --- |
| Path | `C:\Users\nrdan\Desktop\RIFAD_PRODUCTION_PATCH_74.zip` |
| Size | 152 835 398 bytes (~145.8 MiB) |
| SHA256 | `236343113062e43b487bf4ba76ce6d610935196d19a100e984d47fe8616913db` |
| Rebuild | `npm run build` then `npm run package:production-patch-74` |

## Database migration

**No** — login behavior only; no schema or data migration.

## Verification (local)

| Gate | Result |
| --- | --- |
| `npm run typecheck` | PASS |
| `npm run lint` | PASS (existing script warnings only) |
| `npm run build` | PASS |
| `npm test` | **454** tests, 0 failures |
| Focused | `tests/integration/rifad-074-admin-username-login.test.ts`, `rifad-073-admin-login-turnstile.test.ts` |

Focused scenarios (isolated JSON store + synthetic accounts only):

- Admin portal: username + password → 200, `role: admin`
- Bad password → 401 generic Arabic message, no session cookie
- Buyer username + valid password + `loginContext: admin_portal` → 401, no session
- Email/phone only on admin portal → 400
- Turnstile enforced: missing / invalid token → 403 `turnstile_failed`
- Staff `mfaEnabled: true` → login still 200 (MFA remains post-login)
- Public login by phone unchanged (no `loginContext`)

## Deploy — `rifad.service` (owner)

```bash
sudo systemctl stop rifad
cd /opt/rifad
STAMP=$(date +%Y%m%d%H%M)
mkdir -p "/opt/rifad/.patch74-backup-$STAMP"
cp -a dist "/opt/rifad/.patch74-backup-$STAMP/"
cp -a src/App.tsx \
  src/components/admin/AdminLoginPortal.tsx \
  src/lib/api.ts \
  server/auth/routes.ts \
  server/auth/username.ts \
  "/opt/rifad/.patch74-backup-$STAMP/"
unzip -o ~/RIFAD_PRODUCTION_PATCH_74.zip -d /opt/rifad
sudo systemctl start rifad
```

### Rollback

```bash
sudo systemctl stop rifad
cd /opt/rifad
rm -rf dist
cp -a "/opt/rifad/.patch74-backup-YYYYMMDDHHMM/dist" ./dist
cp -a "/opt/rifad/.patch74-backup-YYYYMMDDHHMM/"{App.tsx,AdminLoginPortal.tsx,api.ts,routes.ts,username.ts} … # restore from backup tree
sudo systemctl start rifad
```

(Use the backup folder created at deploy time; paths listed in `PATCH_74_DEPLOY.md` inside the zip.)

## Post-deploy acceptance (owner)

1. Open `https://rifadksa.com/nasl-secure-admin` — fields: **اسم المستخدم**, **كلمة المرور**, Turnstile, **تسجيل الدخول** only (no phone/email tabs).
2. Sign in with production owner username **`khaled.admin`** and owner password (unchanged by this patch).
3. Confirm public `/login` still supports phone/email flows and Turnstile.