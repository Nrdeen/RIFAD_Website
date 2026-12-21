# Rollback snapshot (pre-015B-A)

Captured at start of 015B-A into `rollback/`:

- `server/newsletter/*` (pre-change copies)
- `NewsletterCampaignsSection.tsx.pre-015b-a`
- `rifad-015b-newsletter.test.ts.pre-015b-a`

Restore by copying files back; run `npm test` (expect 269+ before optional new tests removed).