# Deletion request lifecycle

States: submitted → verification → pending_review → approved/rejected/cancelled → scheduled → processing → completed/failed.

- Store: `PrivacyDeletionRequestStore` (JSON + `privacy_deletion_request_records` PG migration `0014`)
- User APIs: GET/POST `/api/v1/me/privacy/deletion-request`, POST cancel
- Admin: GET list, POST `.../:id/transition`
