# 03 — Editable Content Inventory (post-implementation audit, §24)

Legend — **Storage:** `CMS:<doc>` = CMS document (JSON `data/cms-store.json` / PostgreSQL `cms_documents`), `AUTH` = existing authoritative system. **Publication:** D = draft → preview → publish/schedule with revisions; W = item display windows (start/end) apply automatically; I = immediate in the authoritative system. **Perm:** minimum to edit (publishing additionally needs `cms:publish`). **Verified:** automated evidence (U = unit, I = integration, A = browser acceptance scenario, V = visual comparison).

## 1. Owner-managed content

| Page / component | Editable content | Admin location | Storage | Publication | AR/EN | Perm | Verified |
|---|---|---|---|---|---|---|---|
| Top announcement bar (`App.tsx` SiteAnnouncementBanner) | Text, details, CTA label/target, icon/custom icon, tone/custom colors, dismissible, devices, pages, priority, archive | الإعلانات الترويجية | CMS:announcements | D + W | both | cms:edit | I(S1,S12,S16), A(S1,S12) |
| Promo offer dialog (hero + bar) | Title, subtitle, description, bullets, buttons | الصفحات والمحتوى › نافذة العرض الترويجي | CMS:pages.promoOffer | D (new financial claims need cms:legal) | both | cms:edit | I |
| Home hero (`HeroSearch.tsx`) | Slides: eyebrow/title/description, 6 responsive images incl. dark, focal per device, overlay, text color/alignment, search toggle, 2 CTAs, alt text, windows; carousel autoplay/interval/transition/animation/arrows/dots/pause/swipe | بانرات الصفحة الرئيسية | CMS:homeHero | D + W | both | cms:edit + cms:media | A(S2,S3,S6), V |
| Inner page banners (17 pages, `InnerPageBanner.tsx`) | Shared light/dark artwork per device, focal, heights, alignment, title/subtitle style, overlay, title rule, dark curve, mirroring; per-page custom text and dedicated image | بانرات الصفحات الداخلية | CMS:innerBanners | D | both | cms:edit | A(S4,S5), V |
| Home section order & visibility (`CmsHomeSections`) | Order, visibility, devices, windows, 3 custom templates (promo banner, info cards, CTA band) | أقسام الصفحة الرئيسية | CMS:homeSections | D + W | both | cms:edit | A(S8) |
| Home sections copy | Eyebrow/title/subtitle of every section (categories, latest listings, ticker, how-it-works, price index, boost spotlight, dual action, packages, FAQ, newsletter, featured breeds/breeders, services) + boost CTA and buyer/seller card texts | أقسام الصفحة الرئيسية | CMS:homeSections | D | both (empty = approved copy) | cms:edit | U, V |
| Home section content selection | Featured categories (order), pinned listings, featured breeds/breeders, item limits, latest-listings layout | أقسام الصفحة الرئيسية | CMS:homeSections | D | n/a | cms:edit | I |
| Header (`Header.tsx`) | Link labels/order/visibility; 4 mega menus: feature card (texts, image, position, target), groups (name, caption, image, target, visibility), links (label, internal target, visibility); auto category groups toggle | التنقل والقوائم الكبيرة | CMS:navigation | D | both | cms:navigation | U, V |
| Mobile bottom bar (`MobileBottomNav.tsx`) | Labels, order, visibility (Home/Account protected), label display | التنقل… / العرض على الجوال | CMS:navigation, CMS:responsive | D | both | cms:navigation | U |
| Branding (site-wide) | Name, tagline, description, 12 color tokens (contrast-checked), theme colors, typography, radius, button style | الهوية البصرية | CMS:branding | D | both | cms:branding | U, A(S7) |
| Logos & icons (`BrandLogo.tsx`, head) | Primary/light/dark/footer/symbol logos, favicon, Apple touch, PWA 192/512 (+ manifest) | الشعارات والأيقونات | CMS:branding | D | n/a | cms:branding | A(S7), I(manifest) |
| Footer (`Footer.tsx`) | Description, copyright, logo variant, toggles, link groups & links, legal links, agreement modal content | إدارة التذييل + الصفحات › اتفاقية الخدمة | CMS:footer, CMS:pages.agreement | D | both | cms:navigation (+ cms:legal for agreement) | A(S9) |
| Contact details (footer, contact page, quick contact, `{{phone}}`/`{{email}}`) | Phone, display, WhatsApp, emails, support hours, address, social accounts | معلومات التواصل | CMS:contact | D | both (hours strict) | cms:edit | A(S9) |
| Contact page quick-contact band | Visibility, eyebrow, title, description, buttons | الصفحات › شريط التواصل السريع | CMS:pages.contactQuick | D | both | cms:edit | V |
| About page (`KnowledgePolicyViews.tsx`) | All texts, numbered steps, highlights, FAQ, CTA band, rich text | الصفحات › من نحن | CMS:pages.about | D | both | cms:edit | V |
| Rules / privacy / terms / agreement | Heading, summary, sections & points, rich text, version, effective date, archive display | الصفحات › (⚖) | CMS:pages.* | D, versioned & archived | both | cms:legal | I |
| How it works (`HowItWorksView.tsx`) | Buyer/seller steps (text, button, target), safety rules/title, guarantees strip, trust pillars, rich text | الصفحات › كيف يعمل السوق + نصوص الصفحات الإضافية | CMS:pages.how, pages.copy | D | both | cms:edit | V |
| Help center | Search placeholder, buttons, "still need help" box, rich text | الصفحات › مركز المساعدة | CMS:pages.help | D | both | cms:edit | A(S10) |
| FAQ entries (help, home FAQ data) | Questions and answers | الأسئلة الشائعة (existing) | AUTH | I | per entry | admin | existing tests |
| Page notices (all public pages) | Tone, text, link, pages, windows, archive | الصفحات › تنبيهات الصفحات | CMS:pages.notices | D + W | both | cms:edit | U |
| Commission page notice (`CommissionView.tsx`) | Enable + text (with live rate placeholder) | الصفحات › تنبيه صفحة العمولة | CMS:pages.commissionNotice | D (financial review) | both | cms:edit (+ cms:legal for new claims) | A(S18) |
| Empty states (home listings) | Titles and text | الصفحات › رسائل الحالات الفارغة | CMS:pages.emptyStates | D | both | cms:edit | U |
| Services page (`ServicesView.tsx`) | Service cards (kicker, title, description, points, CTA, target, icon, audiences, order, visibility) + catalog/journey/highlights/request-form headings | عرض الباقات والخدمات + نصوص الصفحات الإضافية | CMS:offerings.services, pages.copy | D | both | cms:edit | V |
| Pricing page (`PricingView.tsx`) | Plan name, description, badge, recommended, order, visibility, core/extra features, CTA labels (member/guest); boost and features section copy | عرض الباقات والخدمات + نصوص الصفحات الإضافية | CMS:offerings.plans, pages.copy | D (financial review) | both | cms:edit | I(S18), V |
| Categories & breeds presentation (header tabs, home categories, footer, featured breeds) | Display name, description, image, icon, order, visibility, featured, archived, SEO | الفئات والسلالات | CMS:catalog (overlay) | D | both | cms:edit | I |
| Categories & breeds data | Creation, structure, linked listings | التصنيفات والسلالات (existing) | AUTH | I | — | admin | existing + new 409 guard |
| SEO (head, crawler HTML, sitemap) | Global defaults, per-page title/description/OG/image/canonical/index for 20 pages | تحسين محركات البحث | CMS:seo | D | both | cms:edit | I(S11), A(S11), U |
| Interface strings | Allow-listed public strings (navigation, tools, sections, footer, listings UI…) | اللغات والترجمة | CMS:translations | D | both | cms:edit | U |
| Mobile/tablet presentation | Hero heights, listing grid columns, mobile typography, bottom-bar labels, compact mobile announcement | العرض على الجوال واللوحي | CMS:responsive | D | n/a | cms:edit | V |
| Media | Upload, replace, alt AR/EN, folders, archive, delete-if-unused, usage | مكتبة الوسائط | CMS media (`cms_media` + storage) | immediate (referenced via documents) | alt both | cms:media | I(S19), A(S2,S19) |
| Commission rate, promo exemption, boost price | Values used everywhere via placeholders | العمولات (existing) | AUTH | I | — | admin | A(S18) |
| Newsletter | Subscriptions/campaigns (data) | النشرة البريدية (existing) | AUTH | I | — | admin | existing |

## 2. Intentionally fixed or protected (not CMS-editable)

| Item | Reason |
|---|---|
| Authentication, registration, OTP, password/MFA screens and messages; account/security menus; role names; validation errors | Security & compliance (§22); excluded from the translation allowlist |
| Plan prices, listing limits, video limits, boost durations and entitlement logic | Entitlement/payment logic (§22); presentation text is editable, numbers come from code/authoritative settings |
| Commission calculations, payment verification, IBAN/receipt flows | §22 financial integrity |
| Calculators' formulas and units (weights, gestation, feast, transport, feed) | Functional logic; their banners and page copy are editable |
| Listing, bidding, messaging, dashboard and admin UI behaviour | Product functionality, not marketing content |
| Occasion definitions (`src/lib/occasions.ts`) and Saudi regions | Routing/data integrity (slugs used in URLs and filters); occasions banner copy is editable |
| Service-request partner types and form field labels | Tied to request routing and validation; headings/subtitle/success text are editable |
| Legal/regulatory cookie & privacy-consent texts from the privacy-compliance phase | Compliance-reviewed texts; change through a reviewed release |
| Security headers, CSP, rate limits, session settings, AI provider configuration | §22 |
| Approved component layouts (Tasmem4) | Owner controls content and presets; free-form layout editing would break the approved design |
| How-it-works page breadcrumbs and role tabs (Arabic-only chrome) | Pre-existing Arabic-only navigation chrome; content blocks are editable and bilingual |

## 3. Audit conclusion

Routine changes to existing content, images, banners, branding, announcements, navigation and public information no longer require a developer. Remaining fixed items are functional, financial, security or routing concerns, each documented above.
