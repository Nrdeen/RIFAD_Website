# Account deletion & retention design

**No live deletes in RIFAD-011.**

1. User submits deletion request (authenticated).
2. Cooling-off period (owner-configurable, suggested 14d).
3. Worker anonymizes or removes PII; retains commission/audit where law requires.
4. Listings: unpublish or transfer per owner policy.

Worker gated by `PRIVACY_ACCOUNT_DELETION_WORKER=1` (default **off**).