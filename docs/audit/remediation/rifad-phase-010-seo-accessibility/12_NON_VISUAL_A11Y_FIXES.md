# Non-visual accessibility fixes applied

1. Skip link (visible on keyboard focus) → `#main-content`.
2. `<main id="main-content" tabIndex={-1}>` for focus target.
3. Existing toast `role="status"` `aria-live="polite"` retained.

No color/contrast changes in this ticket.