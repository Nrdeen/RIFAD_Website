# RIFAD-013B — Enterprise administration security

| Doc | Topic |
|-----|--------|
| `01_EXECUTIVE_SUMMARY.md` | Scope & verdict |
| `02_RBAC_MATRIX.md` | Staff roles + permissions |
| `03_MFA_TOTP.md` | Local TOTP + recovery codes |
| `04_STAFF_AND_SESSIONS.md` | Provisioning, revoke, guards |
| `05_AUDIT_AND_THREAT_MODEL.md` | Events + risks |
| `06_PRODUCTION_ACTIVATION.md` | Checklist (do not enable on owner) |
| `07_OWNER_KHALED_ACTIVATION_PLAN.md` | **Plan only — not executed** |
| `22_SCORECARD.json` | Phase verdict |

**Code:** `server/adminEnterprise/*`, migration `drizzle/0016_admin_enterprise_security.sql`, routes `/api/v1/admin/enterprise/*`.

**Not done:** Full Postgres enterprise store wiring (JSON isolated store used); Chrome/Edge native matrix; live `khaled.admin` promotion/MFA.