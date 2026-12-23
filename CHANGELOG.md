# Changelog

All notable changes to **Cadence** (`com.ferreccio.cadence`) are documented in this file.
This project adheres to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html) and [Conventional Commits](https://www.conventionalcommits.org/).

## [0.6.1] - 2026-12-23

### Breaking Changes
- None.

### Features
- **Half-Day Off (`half_day_off`)**: Added SQLite Migration `007_v061_half_day_off.sql` and a new `Half Day Off (50% target)` time-off option (e.g., Christmas Eve / New Year's Eve) that sets daily target to 50% while keeping Pomodoro and hydration alerts active during the half shift.
- **Revoke Overtime & Burnout Cap Explainer (`revoke_overtime`)**: Added a plain-language explanation of overtime authorization in `WindDownModal` and a `Remove` button on every logged overtime entry.
- **Inline Move & Remove for Suggested Blocks (`move_schedule_block`, `delete_schedule_block`)**: Added inline `Move` (24h `HH:MM` input preserving duration) and `Remove` actions directly on every non-meeting block row in `DailyTimeline` (`62/62` IPC commands).
- **Clickable Version Changelog (`WhatsNewModal`) & Structured Desktop Menu Bar (`HeaderBar`)**: Clicking the version badge (`v0.6.1 · OFFICIAL`) or "See what's new" in the update banner opens a modal displaying the version's changelog highlights. Reorganized the top bar into 3 structured desktop dropdown menus (`Workday`, `View`, `System`) while keeping Locale and DND quick controls immediately accessible.

### Fixes
- Fixed horizontal overflow in `SettingsModal` custom holiday form (`grid-cols-2`), added sleek theme-aware custom scrollbars in `src/styles/index.css`, and removed duplicate holiday country input from `Desktop & Shortcuts`.

### Performance
- None.

## [0.6.0] - 2026-12-23

### Breaking Changes
- None.

### Features
- **Vertical Sidebar Settings Redesign (`SettingsModal.tsx`)**: Redesigned Preferences with a vertical left sidebar (Linear/Raycast style), 7 interactive weekday toggle pills (`Mon`–`Sun`) replacing `1,2,3,4,5` CSV input, live net target summary (`8h 24m/day · 42h/week`), 1-click Pomodoro presets (`25/5`, `50/10`, `45/10`), and unsaved-changes indicator.
- **24-Hour Time Input (`Time24Input.tsx`)**: Replaced native `<input type="time">` in `AdjustTimecardModal` and `SettingsModal` to eliminate Windows WebView2 AM/PM confusion (`12:00 am` vs `12:00 pm`).
- **Country Selector in Holidays Tab**: Added an interactive country selector (`BR`, `US`, `PT`, `ES`, `IT`, etc.) directly inside `Holidays & Time Off` for 1-click BrasilAPI / Nager.Date switching.
- **Configurable Global Shortcuts (`get_global_shortcuts`, `save_global_shortcuts`)**: Replaced ABNT2-conflicting `Ctrl+Alt+W` (`AltGr+W = ?`) with `CommandOrControl+Shift+Alt+...` defaults and added per-shortcut editing & enable/disable toggles in `Desktop & Shortcuts`.
- **Cumulative Bank of Hours (`cumulative_balance_min`)**: `TimecardCard` now displays both daily balance and cumulative bank of hours since `effective_start_date`.
- **Modular Architecture (`ADR-004`, `ADR-005`), 15-Case AI Evals & Single-Home Docs**: Decomposed `useI18n.ts`, `cadenceClient.ts`, `services.rs`, and `repositories.rs` via Expand–Contract; added `src-tauri/tests/ai_evals.rs`, `scripts/verify-architecture.mjs`, `scripts/verify-docs.mjs`, and 4-quadrant docs in `docs/README.md`.

### Fixes
- Guaranteed `holiday`, `vacation`, and `day_off` precedence over `future` in `build_workday_map` so upcoming holidays (e.g., Dec 25) and vacations display properly in the Workday Map.
- Fixed false red `Deficit -504m` on future dates in `TimecardCard`, replacing it with a calm `Scheduled · target` badge.
- Upgraded `zod` to `4.6.7` (resolving `GHSA-mrhx-c7xc-m3w5`) and upgraded GitHub Actions to Node 24 (`upload-artifact@v7`, `download-artifact@v8`, `sccache-action@v0.0.11`).

### Performance
- None.

## [0.5.0] - 2026-12-22

### Breaking Changes
- None.

### Features
- **Living Workday Orchestration (`auto_orchestrate_workday`)**: Added SQLite Migration `006_v050_living_workday.sql` and live Punch ↔ Timeline ↔ Pomodoro orchestration: `Clock In` skips past unexecuted blocks and auto-starts the active focus Pomodoro, `Lunch Out` pauses focus and loads Lunch, `Lunch In` auto-starts the afternoon focus cycle, and `Clock Out` stops the timer and hides the native mini-widget (configurable in `Settings -> Workday`).
- **Live Elapsed Work Counter & Non-Punitive In-Progress Balance**: `TimecardCard` now updates `Worked / Target` live minute-by-minute with an accessible progress bar and displays a calm `In progress · Xh Ym remaining` pill while working/lunch instead of a punitive red morning deficit.
- **Multi-Day Dashboard Navigation (`get_day_overview`)**: Added `◀`, date picker, `▶`, `Today`, and `Workday Map` controls to `DailyTimeline`, allowing users to inspect past days' punches/history or preview/schedule future days' meetings and blocks, plus a `NOW · HH:MM` indicator on today's active block.
- **Monthly Workday Map (`Mapa da Jornada` — `get_workday_map`, `set_tracking_start_date`)**: Added an accessible Mon–Sun monthly calendar grid (`WorkdayMapGrid` / `WorkdayMapModal`, also embedded in `ReportsModal -> Monthly`) with an inline editable **Journey Start Date** (defaulting to global `MIN(workday_date)` across all months), highlighting `Missing Punch` workdays, `On Target`, `Overtime`, `Deficit`, `Holiday`, `Vacation`, `Day Off`, `Weekend`, and `Pre-tracking` days with 1-click navigation or punch adjustment.
- **Zero-Duplication CI Pipeline**: Added `.github/workflows/ci.yml` to warm default-branch (`main`) caches (`pnpm`, `rust-cache`, `sccache`), refactored `.github/workflows/release.yml` to build `dist/` once as an artifact reused by Windows/Linux without Node/`pnpm`, and moved macOS to on-demand `workflow_dispatch`.

### Fixes
- **Local Wall-Clock Timezone Authority (`ClockPort::local_wall_now`)**: Fixed the +3h expected-exit offset (`21:11` instead of `18:11` in `-03:00`) and late-night date rollover by anchoring `today_date()`, timecard punches, live worked minutes, and Auto-DND to the local wall clock.
- **Retroactive `adjust_timecard` (`HH:MM` + `0m` Target + Prefill)**: Fixed `adjust_timecard` to accept `HH:MM` / `HH:MM:SS` and RFC3339 timestamps, zero `target_work_min` on weekends/holidays/time-off, extract plain Tauri `{ code, message }` errors, and prefill existing punches on date change in `AdjustTimecardModal`.
- **Single Mini-Widget, 100% Block i18n & Clean Header**: Prevented duplicate in-DOM mini-widget rendering in Tauri desktop mode, localized `Break · Water` / `Break · Water + Stretch` across `ActiveTimerStrip` and `FloatingMiniWidget` in all 4 locales, and moved Alert Previews from `HeaderBar` into `Settings -> Desktop & Shortcuts`.

### Performance
- Reduced idle 1-second `tick()` SQLite queries by >93% via a 15-second in-memory DND cache with immediate mutation invalidation, deduplicated `get_bootstrap_state()` SQLite reads, added System Tray icon/tooltip diffing to avoid redundant PNG decodes, and lazy-loaded `DemandHubPanel` tasks only when the `Tasks` tab is active.

## [0.4.0] - 2026-12-22

### Breaking Changes
- None.

### Features
- **Manual & Retroactive Timecard Adjustments**: Added `AdjustTimecardModal` accessible from `TimecardCard` (today) and `ReportsModal` (any past date), with chronological punch validation, non-future enforcement, optional 200-char reason (`workday_sessions.adjustment_reason` via SQLite Migration `005`), deterministic balance recalculation, and `Adjusted` badge.
- **Vacation & Day-Off Management (`time_off_entries`)**: Added `time_off_entries` (`vacation` date ranges and `day_off` entries) in Migration `005`, managed in `Settings -> Holidays & Time Off`. Covered dates automatically receive `target_work_min = 0` in Daily/Monthly reports (preventing false deficits) and suppress Tier 2/3 wellness & Pomodoro alerts (identical to holidays).
- **Lightweight GitHub Release Update Checker**: Added pure-domain SemVer 2.0.0 comparator (`domain/updater.rs`), PAT-aware `github_releases.rs` adapter (reusing OS Keychain GitHub PAT when connected, silent `unavailable` fallback when offline/404), dismissible `UpdateBanner` in `HeaderBar`, and manual **Check for updates** control in `Settings -> Preferences`.
- **i18n & Backup Parity**: Complete 4-locale (`en`, `pt-BR`, `es`, `it`) coverage and secret-free backup support for `adjustment_reason` and `time_off_entries`.

### Fixes
- None.

### Performance
- None.

## [0.3.0] - 2026-12-21

### Breaking Changes
- None.

### Features
- **Demand Hub & Slack FIFO Queue**: Collapsible 3rd-column `DemandHubPanel` with strict oldest-first FIFO ordering (`received_at ASC`), search, urgency badges, `Mark Done` / `Defer` triage actions, and inline Human-in-the-Loop Local AI reply drafter (3 clickable options, editable textarea, explicit `Send to Slack` via `chat.postMessage`, 3s timeout + deterministic fallback, `<untrusted_input>` sandboxing).
- **Connected Dev & Task Hub (`TaskProvider`)**: Multi-account `GitLabAdapter` (including self-hosted `base_url` + CI pipeline status), `GitHubAdapter` (including Enterprise `base_url` + Actions status), and `ClickUpAdapter` (REST v2) with OS Keychain PAT isolation (`pat:{account_id}:token`).
- **Task Auto-Correlation, AI Rank & Pomodoro Binding**: Pure-domain `correlate_tasks` mapping `CU-XX` / ClickUp URLs into `task_correlations`, manual link/unlink override, Local AI `triage_tasks_ai` (prioritizing failed CI & blockers with deterministic fallback), and `Bind to Pomodoro` updating `schedule_blocks.task_id` and active timer title.
- **Opt-In External Calendar Writes**: Disabled-by-default `accounts.write_enabled` (SQLite Migration `004_v030_account_write_scope.sql`) with Radix Switch in `IntegrationsModal`, external event creation (`create_external_event`) in `NewLocalEventModal`, and `Going ✓` / `Decline & Notify` RSVP (`respond_to_calendar_event`) on `DailyTimeline` for Google Calendar and Outlook/M365.
- **i18n & Integrations UI**: New `Dev & Messaging` PAT tab in `IntegrationsModal`, real Dev & Messaging status row in `ConnectionsCard`, and full 4-locale (`en`, `pt-BR`, `es`, `it`) coverage.

### Fixes
- Configured Windows NSIS per-user install mode (`installMode: "currentUser"`) and clean process exit on `main` window `CloseRequested` so uninstalling or upgrading Cadence no longer fails with `Insufficient permissions to close Cadence` / `Failed to kill Cadence`.
- Eliminated startup `state not managed for field 'service'` race condition by calling `app.manage(service)` before showing the `main` window and adding bounded retry to `useBootstrapState`.
- Localized deterministic schedule block titles (`Break · Water`, `Break · Water + Stretch`, `Long Break`, `Lunch Break`, `Morning/Afternoon Triage`) across all 4 locales (`en`, `pt-BR`, `es`, `it`).
- Deduplicated connected accounts by `account.id` in `useConnectIcsAccount` and `useConnectOAuthAccount` TanStack Query cache updates to prevent duplicate React keys on concurrent `cadence://sync-status` refetches.

### Performance
- None.

## [0.2.0] - 2026-12-21

### Breaking Changes
- None.

### Features
- Daily & Monthly local SQLite reports (`ReportsModal`) with Day-0 empty state, 4 KPI cards, segmented time-distribution bar, holiday `0m target` rows, formula-safe RFC 4180 CSV export, and Markdown clipboard export.
- Sanitized versioned JSON Backup & Restore (`schema_version: "1.0"`) with `Merge` / `Replace` modes, `#[serde(deny_unknown_fields)]` (including `WorkdaySettings`), recursive rejection of 8 forbidden secret keys, incompatible major-version guard, and atomic SQLite transactions.
- Automatic public holiday sync via **BrasilAPI** (`BR`) and **Nager.Date** (international) with offline SQLite cache, municipal/state/custom CRUD, and automatic Tier 2/3 alert suppression on holidays.
- Full 4-locale i18n (`pt-BR`, `en`, `es`, `it`) with first-run OS locale auto-detection decoupled from `country_code`.
- Loopback-only Local AI router (`Ollama` / `OpenAI-compatible`) with hard `3s` timeout, `<untrusted_input>` sandboxing/escaping, validation against busy/manual/non-planned blocks, silent deterministic fallback, split-pane Skill Editor, and 4 built-in `/skill-creator`-compliant skills (`rebalancer`, `slack-drafter`, `task-triager`, `meeting-prep`) passing mandatory 3-case eval suites.
- Migration `003_v020_local_ai_settings.sql` with pre-migration `.bak.2` backup, `workdays_csv` validation, and 16 new typed IPC commands (33 total).

### Fixes
- Fixed `rebalance_day` reflow so AI-shifted anchors do not overlap manual/non-planned blocks, are not duplicated by `place_anchor`, and are cleanly replaced on schedule rebuilds.
- Aligned canonical 8-key forbidden secret list across Rust (`backup.rs`), React (`SettingsModal.tsx`), and recursive in-memory mock (`cadenceClient.ts`).
- Added holiday alert-suppression parity to in-memory mock `recomputeDnd()`.

### Performance
- Trimmed `tokio` features (`full` → minimal required set) and added `[profile.release]` (`debug = false`, `strip = "symbols"`, `incremental = false`) in `src-tauri/Cargo.toml`.
- Added `swatinem/rust-cache@v2`, `actions/cache@v6` for Tauri bundler tools (`WiX`/`NSIS`/`linuxdeploy`), `CARGO_INCREMENTAL=0`, Node 24-ready actions (`checkout@v7`, `setup-node@v7`, `pnpm/action-setup@v6`), selective `workflow_dispatch` OS filter, and automatic macOS skip on `alpha`/`beta`/`rc` prerelease tags in `.github/workflows/release.yml`.

## [0.2.0-beta.1] - 2026-12-21

### Breaking Changes
- None.

### Features
- Milestone update (summarize delivered features here).

### Fixes
- None.

### Performance
- None.

## [0.1.0] - 2026-12-21

### Breaking Changes
- None.

### Features
- SQLite WAL storage with ordered migrations (`001_initial_schema.sql`, `002_ui_preferences.sql`), pre-migration `.bak.<version>` snapshots, `CHECK` constraints, FK cascades, and idempotent `UNIQUE(account_id, external_id)` upserts.
- Pure Rust domain core (`domain/`): deterministic Auto-Scheduler (meetings > anchors ±45m > Pomodoro > bundled micro-breaks), Timecard/Balance & lunch overrun engine with capped Overtime Guardrail, monotonic `ClockPort` timer with `> 10m` Sleep/Wake gap recovery, Auto-DND 3-tier suppression policy, and multi-monitor bounds clamping.
- Read-only calendar adapters (`ICS` RFC 5545 with `.ics` local path validation, `Google Calendar`, and `Outlook/Microsoft 365` OAuth 2.0 PKCE S256 loopback with zero embedded `client_secret`) and OS Keychain secret isolation (`keyring`).
- Thin Tauri v2 IPC presentation layer (17 typed commands, secret-redacting `CommandError`, `cadence://*` multi-window events, System Tray with 5 state icons, global shortcuts `Ctrl+Alt+P/W/D/L`).
- React 19 + Tailwind v4 + Radix UI dashboard, standalone `?surface=mini-widget` floating pill (320x80), `< 60s` onboarding, Wind-Down card, 4-locale i18n (`pt-BR | en | es | it`) decoupled from `country_code`, and Dark/WCAG AA Light semantic tokens.
- Vitest Triple AAA unit/integration suites (20 tests), Playwright E2E suite (6 tests), atomic version sync script (`scripts/bump-version.mjs`), and tag-triggered 3-OS release CI (`.github/workflows/release.yml`).

### Fixes
- Preserved `lunch_delta_min` across `get_bootstrap_state()` reloads after resolving a sleep gap as `LunchOrBreak` following `LunchOut` + `LunchIn`.
- Sized native `mini-widget` window to `320x80` to prevent clipping the floating pill.
- Added inline SVG data-URI favicon to prevent `/favicon.ico` 404 console errors.
- Toggled `manual_enabled` cleanly in header Auto-DND button during busy meetings.

### Performance
- Instrumented `startup_ms` in Rust core and best-effort Linux `VmRSS` `idle_ram_mb` telemetry (returns `None` on non-Linux until native Windows telemetry is added).

## [0.1.0-alpha.1] - 2026-12-21

### Breaking Changes
- Initial alpha schema and IPC contracts (`v0.1.0-alpha.1`).

### Features
- Governance bootstrap, Clean Architecture layout, ADRs (`ADR-001` to `ADR-003`), and master SVG/Tauri icon kit.

### Fixes
- None yet.

### Performance
- Target budgets defined: cold startup `< 300ms`, idle RAM `< 100MB` (target `< 70MB`).
