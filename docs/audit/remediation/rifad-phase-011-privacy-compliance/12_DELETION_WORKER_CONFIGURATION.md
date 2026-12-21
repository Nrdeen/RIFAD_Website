# Deletion worker configuration

| Env | Default | Meaning |
|-----|---------|---------|
| `PRIVACY_ACCOUNT_DELETION_WORKER` | unset | Worker **disabled** |
| `PRIVACY_ACCOUNT_DELETION_WORKER=1` | — | Enables request path only; execution still **501** until implemented |

Code: `server/privacy/flags.ts`. **Do not enable in production** without legal + ops sign-off.