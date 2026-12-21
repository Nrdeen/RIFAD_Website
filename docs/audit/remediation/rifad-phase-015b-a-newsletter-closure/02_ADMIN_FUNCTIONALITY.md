# Admin functionality

**API:** overview, subscribers (paged), consent history, CSV/XLSX export, campaigns CRUD, send, schedule (Riyadh), cancel, per-campaign delivery stats.

**UI:** `NewsletterCampaignsSection` — live overview JSON, subscriber list, campaign list, CSV + XLSX export, new draft. Rich WYSIWYG editor / per-campaign preview modals: **not** in scope for this closure tranche.

**Metrics:** subscriber counts via `GROUP BY status`; campaigns via `countCampaignsByStatus`; delivery stats from `newsletter_delivery_attempts`.