# Admin newsletter UI (015B-FINAL)

**Component:** `src/components/admin/marai/newsletter/NewsletterAdminSection.tsx` (exported as `NewsletterCampaignsSection`)

**Tabs (wired):**
- Overview — `getAdminNewsletterOverview`, KPI cards, provider/worker flags from API
- Subscribers — search/status filter, pagination, consent history, CSV/XLSX export links
- Campaigns — draft list, bilingual editor, eligible count, version-bound confirm, send/schedule/cancel, desktop/mobile preview
- Templates — presets (news/announcements/promotions/services) + `saveAdminNewsletterTemplate`
- Delivery — `getAdminNewsletterDeliveries` table
- Settings — read-only provider/worker/emergency env documentation (no secrets)

**New thin API surfaces (no backend redesign):** PATCH campaign, templates list/save, deliveries list, recipient count.