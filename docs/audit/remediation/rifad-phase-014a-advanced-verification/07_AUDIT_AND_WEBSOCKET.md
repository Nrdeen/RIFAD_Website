# Audit redaction & WebSocket auth

**Audit:** `014A-SEC-AUDIT-01` — no `otpauth` substring in stored audit payloads.

**WebSocket:** `014A-SEC-WS-01` — `/ws` without session cookie fails closed (abnormal close `1006` after HTTP 401 upgrade reject). No anonymous subscription channel opened.