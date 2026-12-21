# 08 — External services: Google & Facebook OAuth

## Google

- Env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, optional `GOOGLE_REDIRECT_URI`
- Server: `server/auth/google.ts`, GIS / token verification
- Public client ID exposed to frontend (by design)

## Facebook

- Env: `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, optional `FACEBOOK_REDIRECT_URI`
- Server: `server/auth/facebook.ts`

## Requirements

- Register OAuth apps with **exact** production callback URLs (`APP_URL` + auth paths).
- Facebook **appsecret_proof** supported in code when secret present.
- Disable social buttons in UI when IDs unset (verify in `AuthView` / routes).

## Owner decisions

- Which providers enabled at launch (AR market: Google common; Facebook optional).
- App review / data use policies per platform.