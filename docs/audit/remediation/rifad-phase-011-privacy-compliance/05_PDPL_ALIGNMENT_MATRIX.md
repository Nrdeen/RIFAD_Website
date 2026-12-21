# PDPL alignment matrix (technical mapping — not legal sign-off)

| PDPL theme | Platform behavior | Gap |
|------------|-------------------|-----|
| Lawful basis / notice | In-app policy pages + drafts `07`/`08` | Owner legal approval |
| Access | `GET /api/v1/me/privacy/export` | Extend to messages/offers |
| Correction | Profile/dashboard edits | Document process |
| Deletion | Worker **off**; design `11` | Implementation pending |
| Security | Session, CSRF, rate limits | Incident playbook `18` |
| Cross-border | Gemini optional; mock in tests | DPA with Google if enabled |