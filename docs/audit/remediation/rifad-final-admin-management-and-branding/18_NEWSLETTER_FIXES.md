# 18 — Newsletter fixes (TASK 4)

## Frontend

| Change | File |
|---|---|
| Data hook with load generation refs, mount-once core load, debounced subscriber query (300ms), stale ignore on unmount | `useNewsletterAdminData.ts` |
| Localized errors (AR/EN), retry button, stale-while-revalidate (opacity on refresh, keep overview mounted) | `NewsletterAdminSection.tsx` |
| Error formatter | `newsletterAdminErrors.ts` |
| Remove duplicate shell title for newsletter section | `MaraiAdminShell.tsx` |
| Single in-section `<h1>` + TASK 3 brown/gold tokens (`#4E3B29`, `#C79A54`, `#F5EFE4`, `#E8DCC8`) | `NewsletterAdminSection.tsx` |

## Behaviour after fix

- **One** core load on mount; manual **Refresh** only when clicked.
- Tab switch **does not** refetch entire stack.
- Subscriber list refetches only when filters/page change (debounced search).
- Mock provider labelled in subtitle; send copy says **mock**.

## Not changed

- Newsletter backend routes, RBAC (`reports:read`), consent, rate limits, mock transport.