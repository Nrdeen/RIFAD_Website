# Code change log

- `server/newsletter/*` — new module
- `server.ts` — wire routes; remove legacy inline subscribe
- `server/db/schema.ts`, `drizzle/0017_newsletter_campaigns.sql`
- `src/components/HomeSections.tsx` — consent + pending UX
- `src/components/NewsletterTokenView.tsx`, `src/App.tsx`, `src/lib/router.ts`
- `src/components/admin/marai/NewsletterCampaignsSection.tsx`, `MaraiAdminShell.tsx`
- `tests/integration/rifad-015b-newsletter.test.ts`