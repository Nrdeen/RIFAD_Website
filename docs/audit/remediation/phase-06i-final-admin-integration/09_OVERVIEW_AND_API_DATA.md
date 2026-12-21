# Overview and API data

Overview analytics (`AdminOverviewAnalytics`, shell listing/user panels) consume the same admin props and refresh handlers as pre-integration shell—**no preview/mock stats**.

Unavailable metrics should surface empty/error states from API responses; design-only fabricated KPIs from `preview/mock` were **not** imported.

Notification bell uses live admin notification endpoints when provided by parent shell data loaders.