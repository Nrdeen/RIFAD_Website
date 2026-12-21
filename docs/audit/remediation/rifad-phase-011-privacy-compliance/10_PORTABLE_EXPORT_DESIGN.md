# Portable export design

- **Endpoint:** `GET /api/v1/me/privacy/export` (auth required, `no-store`).
- **Payload:** `rifad-privacy-export.v1` — user profile summary, seller stub, listing ids.
- **Excluded:** credentials, sessions, tokens, full message bodies (future phase).
- **Rate limit:** inherit API/session limits.