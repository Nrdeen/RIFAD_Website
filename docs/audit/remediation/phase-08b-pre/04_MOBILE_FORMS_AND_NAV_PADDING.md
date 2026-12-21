# §5 — Mobile nav vs forms

| Surface | Change |
|---------|--------|
| `AuthView.tsx` | Extra `pb-[calc(6rem+env(safe-area-inset-bottom))]` on mobile so card clears bottom nav |
| `AddListingView.tsx` | `pb-[calc(5.5rem+env(safe-area-inset-bottom))]` on root section |
| Receipt / commission flows | No code change — dashboard uses desktop-first shell; mobile padding inherited from `App` shell |

Screenshots: `screenshots/ux-001/viewport/390_ar_login.png`, add-listing capture deferred to manual browse (not in minimal matrix).