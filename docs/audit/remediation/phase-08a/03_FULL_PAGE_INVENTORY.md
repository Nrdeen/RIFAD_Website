# Full page inventory (§5) — from `src/lib/router.ts` + `Header.tsx` nav

| Route | PageView | Role | Implemented | Primary component |
|-------|----------|------|-------------|-------------------|
| `/` | home | public | YES | HomeSections |
| `/listings` | listings | public | YES | ListingsDirectory |
| `/listings/:id` | detail | public | YES | ListingDetailView |
| `/sellers/:id` | seller | public | YES | SellerProfileView |
| `/breeds` | breeds | public | YES | BreedsAndPricesView |
| `/breeders` | breeders | public | YES | BreedersAndGuidesView |
| `/pricing` | pricing | public | YES | PricingView |
| `/commission` | commission | seller+ | YES | CommissionView |
| `/services` | services | public | YES | ServicesView |
| `/weights` etc. | calculators | public | YES | *CalculatorView |
| `/occasions[/slug]` | occasions | public | YES | OccasionsView |
| `/how` | how | public | YES | HowItWorksView |
| `/help` | help | public | YES | KnowledgePolicyViews |
| `/about`,`/rules`,`/privacy`,`/terms` | static | public | YES | KnowledgePolicyViews |
| `/contact` | contact | public | YES | ContactSection |
| `/login`,`/register` | login | guest | YES | AuthView |
| `/add` | add | seller | YES | AddListingView |
| `/dashboard/*` | dashboard | signed-in | YES | DashboardView |
| `/admin/*` | admin | admin | YES | AdminDashboardPanel |
| `/messages` | messages | signed-in | YES | MessagesView |
| Global AI | — | mock | YES | AiAssistantWidget |
| Site-wide banners | admin design | partial | YES | site-customization + DynamicHeroBanner |

Routes without dedicated marketing URL but reachable via query: `/?listing=id` (legacy detail).