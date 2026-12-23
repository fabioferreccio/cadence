# Settings, Schema & Keychain Reference

## SQLite WAL Migrations (`src-tauri/migrations/`)
- `001_initial_schema.sql` — Core `workday_settings`, `workday_sessions`, `wellness_daily_logs`, `accounts`, `calendar_slots`, `schedule_blocks`, `holidays`, `task_items`, `task_correlations`, `demand_items`.
- `002_ui_preferences.sql` — Key-value `ui_preferences` (onboarding flag, `tracking_start_date`, widget bounds).
- `003_v020_local_ai_settings.sql` — `local_ai_settings` and `ai_skills`.
- `004_v030_account_write_scope.sql` — `accounts.write_enabled` (default `0`).
- `005_v040_timecard_adjustments_and_time_off.sql` — `workday_sessions.adjustment_reason` and `time_off_entries`.
- `006_v050_living_workday.sql` — `workday_settings.auto_orchestrate_workday` (default `1`).
- `007_v061_half_day_off.sql` — Extends `time_off_entries.kind` to support `half_day_off` (50% daily target).

## OS Keychain Keys (`SecretStore`)
- OAuth tokens: `oauth:{account_id}:access_token`, `oauth:{account_id}:refresh_token`
- Personal Access Tokens: `pat:{account_id}:token`

All keys are wiped automatically on `disconnect_account`. See [IPC Commands Reference](ipc-commands.md).
