# Cookies & browser storage

| Mechanism | Purpose | Duration |
|-----------|---------|----------|
| Session cookie (httpOnly) | Authentication | Session / idle timeout |
| CSRF token | Mutation safety | Session |
| `localStorage` `mirbah.lang` | UI language | Persistent |
| Theme (`theme-init.js`) | Light/dark | Persistent |

No third-party ad cookies in codebase. Google/Facebook OAuth cookies only when user initiates social login.