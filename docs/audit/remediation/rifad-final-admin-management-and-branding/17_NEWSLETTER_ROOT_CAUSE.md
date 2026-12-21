# 17 — Newsletter admin root cause (TASK 4)

**Page:** `/admin/newsletter-campaigns` · **Component:** `NewsletterAdminSection.tsx`

## Symptoms

- Overview stats **flicker/disappear** during background reload.
- Intermittent **"Failed to fetch"** in the UI.
- **Repeated reload** behaviour (network tab shows duplicate `/api/v1/admin/newsletter/*` bursts).

## Root causes (reproducible)

### 1. React effect dependency loop (primary)

| Issue | Detail |
|---|---|
| Unstable `t` helper | `const t = (ar, en) => …` recreated every render → `refreshAll` `useCallback` invalidated every render. |
| `useEffect([refreshAll])` | Fired on **every** render → continuous `refreshAll()` → request storm + `setLoading(true)` clearing overview (`tab === 'overview' && !loading && overview`). |
| `loadCampaigns` deps | Depended on `selectedCampaignId`; setting campaign id inside load recreated callback → another `refreshAll` cycle. |

### 2. Duplicate subscriber fetches

`refreshAll` called `loadSubscribers` while a second `useEffect([loadSubscribers])` ran on the same filter changes → races; slower responses could overwrite newer data.

### 3. No stale-response guard

Concurrent refreshes (manual + effect loop) could apply out-of-order responses.

### 4. Raw network errors

`fetch()` `TypeError: Failed to fetch` bubbled to UI unchanged.

### 5. Duplicate page title (UI)

`MaraiAdminShell` strip **and** inner `<h2>` both showed “النشرة البريدية والحملات”.

## Not the cause

- Service worker (API excluded).
- CMS Tasmem4 wiring (newsletter uses dedicated `/api/v1/admin/newsletter/*`).
- PostgreSQL in local JSON mode (same code path as existing 015B tests).

## Evidence

- Code inspection: `NewsletterAdminSection.tsx` (pre-fix) lines 84–143.
- Post-fix: `useNewsletterAdminData.ts` — single mount load, generation refs, debounced subscriber search.