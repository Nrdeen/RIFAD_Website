# Enterprise CSS scope

File: `src/mirbah-admin-enterprise.css`

- Tokens and components under `[data-mirbah-admin]` only (canvas, sidebar, `mirbah-card`, charts chrome).
- Marketplace/customer routes do not set `data-mirbah-admin`; they keep existing global Tailwind theme.

**Build note:** Opening `/*` was required; bare `====` banner lines broke Lightning CSS minify (`Invalid empty selector`).