# 02 · Workday Engine (Timecard, Pomodoro & Map)

The Rust core owns the authoritative clock (`ClockPort::local_wall_now()`) and monotonic timer (`TimerEngine`). See [ADR-004](../adr/ADR-004-local-wall-clock-authority.md).

## Living Workday Orchestration
When `auto_orchestrate_workday` is enabled:
- **Clock In**: Skips elapsed unexecuted blocks, computes live worked minutes and local expected exit, and starts the active Pomodoro automatically.
- **Lunch Out / Lunch In**: Pauses focus during lunch and resumes afternoon focus upon return.
- **Clock Out**: Stops the timer, finalizes the daily balance, and hides the native floating mini-widget.

## Multi-Day Navigation & Workday Map
- Any past or future date can be inspected via `get_day_overview`.
- `get_workday_map` builds a monthly Mon–Sun grid anchored to `effective_start_date` (`tracking_start_date` preference or global `MIN(workday_date)`), highlighting `missing_punch` workdays while assigning `0m` target to holidays, vacations, and days off.

Next: [03 · Local AI Safety & Deterministic Fallback](03-local-ai-safety.md).
