# IPC Commands Reference

All 57 Tauri commands are exposed through the single frontend seam `src/api/cadenceClient.ts` and verified 1:1 by `scripts/verify-architecture.mjs` and `scripts/verify-docs.mjs`.

## Bootstrap, Settings & Windowing
- `get_bootstrap_state` — Load initial dashboard state, today's session, blocks, DND, and metrics.
- `save_settings` — Persist `WorkdaySettings` and re-evaluate schedule/DND.
- `complete_onboarding` — Persist initial workday anchors and mark onboarding complete.
- `set_manual_dnd` — Toggle manual Meeting-Safe / Do Not Disturb mode.
- `set_mini_widget_visibility` — Show or hide the native floating `mini-widget` window.
- `clamp_widget_bounds` — Clamp saved widget coordinates onto active monitor bounds.
- `check_for_updates` — Check GitHub Releases for a newer SemVer tag (PAT-aware, silent fallback).
- `get_global_shortcuts` — Load configurable global desktop shortcuts (ABNT2-safe defaults).
- `save_global_shortcuts` — Persist and dynamically re-register enabled global desktop shortcuts.

## Timecard, Wellness, Timer & Multi-Day Navigation
- `punch_timecard` — Record `clock_in`, `lunch_out`, `lunch_in`, `clock_out`, or `reopen` (with optional auto-orchestration).
- `adjust_timecard` — Manually or retroactively adjust punches (`HH:MM` or RFC3339) with optional reason.
- `authorize_overtime` — Log capped overtime authorization for today.
- `revoke_overtime` — Delete a logged overtime authorization and recalculate today's overtime cap status.
- `log_wellness` — Increment daily `water` or `stretch` counter.
- `timer_action` — Control authoritative Rust timer (`start`, `pause`, `resume`, `complete`, `skip`, `snooze`).
- `resolve_sleep_gap` — Resolve detected OS sleep/wake gap (`lunch_or_break`, `offline_work`, `ignore`).
- `get_day_overview` — Load session, calendar slots, and schedule preview for any past or future date.
- `get_workday_map` — Compute monthly Mon–Sun workday calendar map with `missing_punch` detection.
- `set_tracking_start_date` — Set or clear the inline Journey Start Date (`tracking_start_date`).

## Schedule, Calendars & Opt-In External Writes
- `create_local_event` — Create a local-only schedule block.
- `move_schedule_block` — Move a suggested or local schedule block to a new `HH:MM` start time (preserving duration).
- `delete_schedule_block` — Remove a suggested or local schedule block from the timeline.
- `create_external_event` — Create an event on a Google/Outlook calendar (`write_enabled` opt-in required).
- `hide_calendar_slot` — Hide or unhide a synced calendar meeting locally.
- `respond_to_calendar_event` — RSVP (`accepted` / `declined`) with optional organizer notification (`write_enabled` required).
- `sync_calendars` — Sync all enabled ICS, Google Calendar, and Outlook accounts.
- `connect_ics_account` — Connect a local or remote read-only ICS feed.
- `connect_oauth_account` — Connect Google Calendar or Outlook via OAuth PKCE (tokens in OS Keychain).
- `connect_pat_account` — Connect Slack, GitLab, GitHub, or ClickUp via Personal Access Token (OS Keychain).
- `set_account_write_enabled` — Toggle opt-in external calendar write scope per account.
- `disconnect_account` — Remove account and wipe its secrets from OS Keychain.

## Reports, Holidays, Time Off & Backup
- `get_daily_report` — Compute daily KPIs, time split, and activity rows.
- `get_monthly_report` — Compute monthly totals and per-day breakdown.
- `export_report` — Export daily or monthly report as formula-safe CSV or Markdown.
- `export_backup` — Export secret-free JSON backup (`full`, `settings_only`, `history_only`).
- `import_backup` — Import JSON backup in `merge` or `replace` mode (rejects secret-bearing payloads).
- `list_holidays` — List public and custom holidays for a year and `country_code`.
- `sync_holidays` — Sync public holidays via BrasilAPI / Nager.Date.
- `add_custom_holiday` — Add a custom municipal/company holiday (`0m` target).
- `delete_holiday` — Delete a holiday entry.
- `list_time_off` — List all `vacation` and `day_off` entries.
- `save_time_off` — Create or update a `vacation` range or `day_off` entry (`0m` target + alert suppression).
- `delete_time_off` — Delete a time-off entry.

## Local AI & Skills
- `get_local_ai_config` — Load loopback Local AI configuration (Ollama / LM Studio).
- `save_local_ai_config` — Validate loopback URL and save Local AI configuration.
- `check_local_ai_health` — Probe Local AI endpoint with 3s timeout.
- `list_ai_skills` — List built-in and custom Markdown AI skills.
- `save_ai_skill` — Save a custom or edited AI skill.
- `delete_ai_skill` — Delete a custom AI skill.
- `rebalance_day` — Rebalance today's schedule via Local AI with deterministic fallback.

## Demand Hub (Slack FIFO) & Dev Tasks
- `sync_demands` — Pull latest Slack demands into strict FIFO queue.
- `list_demand_queue` — List Slack demands ordered by `received_at ASC`.
- `draft_demand_replies` — Generate 3 localized Human-in-the-Loop reply options (never sends to Slack).
- `send_demand_reply` — Explicitly send user-approved reply to Slack (`chat.postMessage`).
- `update_demand_status` — Mark a demand `pending`, `deferred`, or `done`.
- `sync_tasks` — Pull open tasks/MRs/PRs from GitLab, GitHub, and ClickUp.
- `list_tasks` — List synced tasks with correlation metadata.
- `auto_correlate_tasks` — Auto-link `CU-XX` / ClickUp URLs across dev providers.
- `link_task_correlation` — Manually link two tasks.
- `unlink_task_correlation` — Manually unlink two tasks.
- `bind_task_to_block` — Bind a task to a Pomodoro block (updates active timer title).
- `triage_tasks_ai` — Prioritize open tasks via Local AI (failed CI first, deterministic fallback).
