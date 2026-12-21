# WebSocket messaging closure

- Handshake: `messaging_ws_buyer_handshake` PASS.
- **Two-context delivery:** buyer WebSocket listens; seller sends `POST /api/v1/conversations/:id/messages`; buyer receives `conversation:updated` or `notification:new` — `messaging_ws_two_context_delivery` PASS.