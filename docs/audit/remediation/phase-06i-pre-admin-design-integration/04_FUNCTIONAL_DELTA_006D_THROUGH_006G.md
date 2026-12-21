# Functional delta — original 006D–006G vs design export

| Capability (original) | Design export | Conflict / gap |
|---------------------|---------------|----------------|
| **006D** intelligent reports (create/download/schedule) | `AdminIntelligentReportsSection` present; mock list only | UI refresh likely; **wire real** `/api/v1/admin/reports` + schedules on merge |
| **006E** report schedules worker | Not in design server (no server) | **Protected on original** — design cannot drop worker routes |
| **006F** monitoring-risk center | **Missing** section + component | **HIGH** — must port `AdminMonitoringSection` + nav item |
| **006G** decision intelligence | **Missing** section + component | **HIGH** — must port `AdminDecisionIntelligenceSection` |
| Commissions / moderation / audit | Both | API shapes must stay aligned with `api.ts` |
| Overview analytics | Design adds `AdminOverviewAnalytics`, priorities, notification bell | Merge visuals; keep original data hooks |

**AdminSection union:** original adds `monitoring-risk` + `decision-intelligence`; design stops at `intelligent-reports` (13 nav ids vs 15).