# Rollback bundle

**Path:** `rollback-pre-edit/` (snapshot before src edits)

| Area | Files |
|------|--------|
| Components | `BreedersAndGuidesView`, `HomeSections`, `SellerProfileView`, `ListingDetailView`, `AiAssistantWidget`, `AuthView`, `App.tsx` |
| Server | `server/domain/marketplace.ts` |
| Tests | `phase07a-breeders-rating-default.test.ts` |

New files (delete to revert UX-001 UI helpers): `src/lib/seller-rating-display.ts`, `src/components/SellerRatingLine.tsx`.

**Restore:** copy rollback tree over repo paths; remove new files; revert harness seed line if needed.