# Missing / Deferred Functionality Register

| Item | Status | Notes |
|------|--------|-------|
| Remote session revocation list | Partial | Settings shows **current browser session** only; `api.logoutAll` exists on legacy dashboard but not exposed in new settings UI |
| Privacy toggles (phone visibility, digests) | UI only | Switches in `SettingsPage` are local state; no backend preference APIs wired |
| Seller listing archive from grid | Partial | `onChangeStatus` only maps **sold** → `onMarkSold`; archive/pending transitions need dedicated APIs |
| Listing create/edit dialogs from design | Excluded | Uses production `onAddListing` / `onEditListing` flows |
| Message attachments | Partial | UI affordance; send path uses text body via existing message API |
| Subscription checkout | By design | `onRequestPlan` opens pricing page, not mock checkout |
| Multi-device session geo labels | Deferred | No sessions API beyond current-session placeholder |
| README in design repo | N/A | Repo root had `INTEGRATION.md` only at clone time |