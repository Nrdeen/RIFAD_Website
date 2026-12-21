# Shell, navigation, and sections

`MaraiAdminShell.tsx` exposes **15** `AdminSection` routes aligned with kickoff:

`overview`, `listings`, `catalog`, `users`, `verification`, `moderation`, `commissions`, `inquiries`, `content`, `design`, `audit`, `ai-command`, `intelligent-reports`, `monitoring-risk`, `decision-intelligence`.

Wrapper: `data-mirbah-admin="true"` + `data-testid="marai-admin-main-scroll"` on main scroll pane (Playwright).

Monitoring/decision wired with original props (`isEn`, `onNotify`, cross-links to reports/monitoring).