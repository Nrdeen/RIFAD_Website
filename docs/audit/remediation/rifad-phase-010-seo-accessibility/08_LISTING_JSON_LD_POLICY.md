# Listing JSON-LD policy

- **@type Product** with `name`, `description`, `url`, optional `Offer` when `priceAmount` present.
- **No** `aggregateRating` or fabricated review counts.
- Serialization escapes `<` in script bodies (`\u003c`).
- Public fields only from `getListingById(..., null)`.