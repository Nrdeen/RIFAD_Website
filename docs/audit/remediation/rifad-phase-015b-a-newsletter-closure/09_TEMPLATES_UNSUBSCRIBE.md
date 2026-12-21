# Templates + unsubscribe

- Campaign bodies: bilingual AR/EN HTML + text
- `wrapNewsletterHtml` / `wrapNewsletterText` — brand names from service config (not trial logo asset)
- RTL/LTR via `dir` on HTML shell
- List-Unsubscribe URL + header on marketing sends
- No open/click tracking pixels (not implemented)
- Unsubscribe page uses POST API; email link lands on SPA then POSTs token