# 07 — UAC, messages, footer, AI

- **Account center** — `HalaliPage.tsx`, `SubscriptionPage.tsx` mobile card layouts + dark tokens; `AccountLayout.tsx` mobile drawer.
- **MessagesView.tsx** — `visualViewport` keyboard-aware shell on mobile (`< 768px`).
- **Footer.tsx** — mobile accordion columns; reversed logo on dark footer; help link copy aligned with Tasmem4.
- **AiAssistantWidget.tsx** — safe-area / viewport handling per handover.
- **Admin marai** — `NewsletterAdminSection.tsx` theme variables for dark mode (no admin API changes).

WebSocket messaging and admin sections still use production routes; `/messages` remains **uncached** in `sw.js`.