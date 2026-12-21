# 01 — Existing System Audit (before RIPP-31)

Scope: `C:\Users\nrdan\Desktop\saudiproje-main` only. Baseline: 293/293 tests passing (`evidence/baseline-npm-test.txt`); rollback snapshot of every file later touched: `rollback-snapshots/pre-rifad-dynamic-cms-20261220/` (+ `.manifest.json`, `.zip`).

## 1. Admin capabilities found

| Area | What existed | Gaps vs. §1–30 |
|---|---|---|
| "استوديو التصميم" (`AdminDesignStudioSection`) | One form over `data/site-customization.json`: announcement bar text/tone/CTA, Arabic copy for a few home sections, section visibility toggles, Arabic inner-banner text for 15 pages, contact phone/WhatsApp/email, footer text, about titles. `PUT /api/v1/admin/site-customization` wrote **straight to the live site**. | No drafts, preview, scheduling, revisions or rollback; no images/media library; Arabic only; no per-device or dark-mode artwork; no navigation, branding, SEO, pages or footer-link management; single coarse `admin` permission; no audit diff. |
| الأسئلة الشائعة | FAQ CRUD (authoritative) | Kept as is; linked from the CMS. |
| التصنيفات والسلالات | Category/breed data and creation | Kept as authoritative; category deletion did not check linked listings (now 409 when in use). |
| العمولات | Commission rate, promo exemption, boost price | Kept authoritative; CMS shows values through placeholders. |
| النشرة البريدية | Subscribers and campaigns | Kept authoritative. |
| Media | Listing photo/video upload only (`server/media.ts`) | No general media library, alt text, variants, usage tracking or deletion protection. |
| RBAC | Enterprise staff roles, deny-by-default admin routes | No content permissions. The owner's admin account has no staff row → resolves to `read_only_analyst`. |

## 2. Public content that was hardcoded

| Surface | Hardcoded items (before) |
|---|---|
| Header (`Header.tsx`) | `EDITORIAL_MENUS`: 4 mega menus (feature cards, 10 groups, ~35 links, images), labels and order |
| Mobile bottom bar | Labels from i18n bundle, fixed order |
| Home hero (`HeroSearch.tsx`) | 4 slides (copy, images, focal positions), carousel timing, promo dialog text |
| Inner banners (`InnerPageBanner.tsx`, `DynamicHeroBanner.tsx`) | Single artwork, per-page copy in presets; only Arabic copy editable through the legacy studio |
| Home sections | Order fixed in `App.tsx`; copy hardcoded (English entirely hardcoded) |
| About / rules / privacy / terms (`KnowledgePolicyViews.tsx`) | Entire content hardcoded including "1%" commission statements |
| Footer (`Footer.tsx`) | Groups/links, legal modal content (hardcoded "1%"), fallback personal phone/email literals |
| Contact (`ContactSection.tsx`, `HomeSections.tsx`) | Fallback phone/email literals, quick-contact copy |
| How it works / help | Steps, safety rules, help page copy |
| Pricing (`PricingView.tsx`) | Plan names, features, badges, CTA labels |
| Services (`ServicesView.tsx`) | Service catalog cards |
| SEO (`seo-head.ts`) | Only home/listings copy; no per-page control, no OG image, sitemap fixed |
| Branding | Logos, favicon/PWA icons, colors, typography fixed in assets/CSS; static manifest |

## 3. Risks identified

1. Legacy studio published immediately with no review, preview or undo.
2. Legal/marketing texts duplicated the commission rate ("1%") — could drift from the authoritative setting.
3. Contact details shown publicly are the legacy defaults (`920000000`, `966500000001`, `support@mirbah.sa`) — must be confirmed by the owner (now editable in "معلومات التواصل").
4. Owner admin lacks an enterprise staff role (cannot edit/publish CMS content until assigned).
5. Category deletion could orphan listings.

All five are addressed or documented (see `10_REMAINING_LIMITATIONS.md` for items needing owner action).
