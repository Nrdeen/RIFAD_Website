# 04 — Domain & HTTPS

## Application expectations

- Production **`APP_URL`** must be **HTTPS** origin (`server/config.ts`).
- **`ALLOWED_ORIGINS`** entries must be HTTPS in production.
- Cookies: `__Host-sid` + `cookieSecure: true` when `NODE_ENV=production`.
- OAuth redirect URIs must match registered URLs (`GOOGLE_REDIRECT_URI`, `FACEBOOK_REDIRECT_URI` or derived from `APP_URL`).

## Recommended topology

```text
User → DNS (A/AAAA) → Reverse proxy (TLS 1.2+) → 127.0.0.1:APP_PORT on app host
```

- **Do not** bind Node to `0.0.0.0` without proxy — config **refuses** all-interface bind.
- Set **`TRUST_PROXY`** to hop count (typically **1** behind single reverse proxy).

## TLS

- Terminate TLS at **nginx**, **Caddy**, **Cloudflare**, or cloud LB.
- HSTS optional at edge (enable after HTTPS stable).
- WebSocket upgrade must pass through proxy (`Upgrade`, `Connection` headers).

## Domain checklist (owner)

| Step | Owner action |
|------|----------------|
| Register domain | Registrar of choice |
| DNS | Point to VPS/LB |
| Certificate | Let’s Encrypt or managed cert |
| Staging host | Separate subdomain + `ALLOWED_ORIGINS` |
| Email DNS | SPF/DKIM/DMARC for newsletter domain (see `06`) |