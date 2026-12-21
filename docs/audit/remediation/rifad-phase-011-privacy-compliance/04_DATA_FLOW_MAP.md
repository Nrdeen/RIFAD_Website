# Data flows (high level)

```mermaid
flowchart LR
  User[User browser] -->|HTTPS + session cookie| API[Express API]
  API --> Store[(JSON or Postgres)]
  API --> Media[Local/S3 media]
  User -->|optional| AI[AI assistant mock/gemini]
  AI --> Store
  Admin[Admin] -->|requireAdmin| API
  Crawler[Search crawler] -->|read-only HTML| SEO[SEO shell /listings/:id]
  SEO --> Store
```