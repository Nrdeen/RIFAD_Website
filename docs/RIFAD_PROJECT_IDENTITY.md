# RIFAD — Canonical Project Identity

| Field | Value |
|-------|--------|
| **Product name** | RIFAD (رِفاد) — Mirbah livestock marketplace |
| **Canonical workspace** | `C:\Users\nrdan\Desktop\saudiproje-main` |
| **Reference-only (do not edit)** | `C:\Users\nrdan\Desktop\souqproje-main` |
| **Git** | Not initialized on canonical tree (by owner policy this run) |

## Shell check (run before every command)

```powershell
Set-Location C:\Users\nrdan\Desktop\saudiproje-main
Get-Location  # must show ...\saudiproje-main
```

## Core surface areas

- **Account Center**: 11 routes — `src/components/accountCenter/config/routes.ts`, shell `src/components/AccountCenterView.tsx`
- **Admin**: 15+ sections — `src/components/admin/*`, enterprise RBAC/MFA under `server/adminEnterprise/`
- **Auth**: `server/auth/*`, UI `src/components/AuthView.tsx`, username login `server/auth/username.ts`
- **International phone**: `src/lib/phone-e164.ts`, `src/components/IntlPhoneField.tsx`, `server/auth/phone.ts`
- **Password policy**: `server/auth/passwordPolicy.ts` — standard **8**, admin **12**
- **Migrations**: `drizzle/` **0000–0016**
- **Regression baseline**: isolated PG/JSON harness — **266** tests (`npm test`) as of reconciliation close

## Protected layout (no redesign in auth reconciliation)

`Header`, `Navbar`, `Footer`, `ListingCard`, homepage shell, Account Center layout, admin dashboard, AI widget.

## Deliverables root

`docs/audit/remediation/rifad-auth-canonical-reconciliation/`