# 06 — Security & Permissions

## 1. Permission model (backend-enforced, deny by default)

New granular permissions in `server/adminEnterprise/rbac.ts`:

| Permission | Allows |
|---|---|
| `cms:view` | Open the CMS hub, read drafts/revisions/schedules/audit/media, admin preview |
| `cms:edit` | Save/discard drafts, reset a draft to defaults |
| `cms:media` | Upload, replace, edit alt text, archive/restore, delete unreferenced media |
| `cms:publish` | Publish and unpublish |
| `cms:schedule` | Schedule and cancel scheduled publications (with `cms:publish`) |
| `cms:branding` | Edit the branding document (colors, logos, icons, typography) |
| `cms:navigation` | Edit navigation and footer |
| `cms:legal` | Change legal documents (rules/privacy/terms/agreement) and approve **new** financial or promotional claims |
| `cms:restore` | Restore earlier revisions |
| `cms:archive` | Archive content/media |

| Staff role | CMS permissions |
|---|---|
| `super_admin` | all (`*`) incl. `cms:legal` |
| `general_admin` | all except `cms:legal` |
| `content_catalog` | `cms:view`, `cms:edit`, `cms:media` (drafts only, no publishing, no branding/navigation) |
| `read_only_analyst` | `cms:view` |
| other roles | none |

* Every `/api/v1/admin/cms/*` route is mapped in `adminRoutePermissions.ts` (`cms:view` gate) and each service method re-checks the specific permission (publish, schedule, branding, navigation, legal, restore). The UI hides/disables controls accordingly, but the server is the authority (tested in S15/S17 and the integration suite).
* Admin users without an enterprise staff row resolve to `read_only_analyst` (pre-existing behaviour).

## 2. Request protections

* CSRF token + same-origin `Origin` check on every mutation (`mutationGuard`), existing session protection, `requireAdmin`.
* Rate limit: CMS media uploads 150 / 15 min per admin in addition to global limits.
* Responses: admin CMS APIs `Cache-Control: no-store`; public config `no-cache` + ETag; preview pages `no-store` + `X-Robots-Tag: noindex, nofollow`.
* Framing: every response keeps `X-Frame-Options: DENY` / `frame-ancestors 'none'` except authenticated preview page GETs (`SAMEORIGIN` / `'self'`) — unit-tested.

## 3. Content safety

* Strict server-side rebuild of every document (unknown fields dropped; type/length/enum checks; IDs `[A-Za-z0-9_-]{1,64}`).
* HTML tags and control characters stripped from all text; no HTML rendering path anywhere (rich text = structured blocks).
* Links: registered internal routes only (admin/API/internal paths blocked), `https://` externals, allow-listed actions; `javascript:`, `data:`, protocol-relative and `http://` rejected. Social URLs must match the platform's domain.
* Colors: contrast checks (4.5:1 for text/buttons, 3:1 decorative warnings); custom announcement colors must reach 4.5:1.
* Protected structure: Home link and mobile Home/Account items cannot be hidden; ≥ 3 mobile items; footer account group and privacy/terms links are mandatory; at least one visible hero slide and mega-menu group.
* Financial integrity: placeholders always render authoritative values; text introducing new financial/promotional claims requires `cms:legal`; CMS changes never alter commission, payment or entitlement calculations (S18).
* Legal integrity: legal edits need `cms:legal`, a version bump and effective date; the previous version is archived automatically on publish.

## 4. Media security

Magic-byte type detection (JPEG/PNG/WebP), SVG/GIF/HTML/polyglots rejected, header-parsed dimensions with decompression-bomb limits, size/quota limits, SHA-256 de-duplication, random storage keys, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox`, `Cross-Origin-Resource-Policy: same-origin`. Unpublished media is only served to `cms:view` sessions; media referenced by published content, drafts or retained revisions cannot be deleted (409) — only archived.

## 5. Audit log

`cms_audit_events` records actor id/name, action (`draft.save`, `publish`, `schedule.create`, `media.upload`, …), document, target, summary and a bounded diff of changed values (≤ 40 entries, values truncated). No passwords, tokens, cookies or environment values are ever written. Readable only with `cms:view`.

## 6. Explicitly out of CMS reach (§22)

Password policies, authentication requirements, authorization rules, admin MFA, database credentials, API keys and AI provider secrets, security middleware, session protection, rate limiting, commission calculation, payment verification, subscription entitlements, protected routes, executable code and production environment variables. The translation editor excludes authentication, account/security menus, validation errors, roles and accessibility-control strings. No paid services or paid AI were introduced; Gemini free-tier restrictions are untouched.

## 7. Owner activation (requires owner authorization — not executed)

The live JSON data has no enterprise staff assignment for the owner's admin account, so it currently resolves to `read_only_analyst` and can **view** the CMS but not edit or publish. Granting `super_admin` (or `general_admin`) to the owner's account is a change to live security data and was intentionally not performed. See `10_REMAINING_LIMITATIONS.md` for the exact, reversible step.
