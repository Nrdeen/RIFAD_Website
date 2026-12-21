# Analytics domains A–I

| ID | Domain | Primary sources |
|----|--------|-----------------|
| A | Users & roles | `getAdminOverview().users` |
| B | Seller verification | `overview.sellers` |
| C | Listings pipeline | `overview.listings` |
| D | Reports & moderation | `overview.reports` + pending listings |
| E | Comments | `overview.comments` |
| F | Commissions | `getAdminCommissions` sample (cap 50) |
| G | Audit | `overview.recentActivity` |
| H | Admin AI | catalog markers `partial` / `missing` |
| I | Period meta | Riyadh labels; interval rollups `partial` until 006D |

Implementation: `buildAdminAnalyticsSnapshot(repo, period)` in `adminAnalytics.ts`.