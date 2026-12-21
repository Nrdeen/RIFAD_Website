# Period engine (`adminPeriodEngine.ts`)

Presets: `today`, `yesterday`, `7d`, `30d`, `current_month`, `previous_month`, `year`, `custom` (max **366** days).  
Compare: `compareMode=previous_period` → parallel bounds in `periodBounds.compare`.  
HTTP: `preset` / `period`, `rangeStart`, `rangeEnd`, `compare=previous_period`.  
Historical: audit log entries filtered by Riyadh UTC bounds → `snapshot.historical`.