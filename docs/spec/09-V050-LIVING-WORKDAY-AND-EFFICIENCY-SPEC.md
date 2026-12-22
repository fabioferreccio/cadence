# Cadence `v0.5.0` Specification — Living Workday, Multi-Day Timeline, Workday Map & CI/Runtime Efficiency

**Status:** Approved Scope Contract (`GO`)  
**Target Release:** `v0.5.0` (`com.ferreccio.cadence`)

---

## 1. Local Wall-Clock Authority & Timezone Consistency (`ClockPort`)

### Root Cause
`SystemClock::now_utc()` returned UTC (`11:47Z` at `08:47 -03:00`), whereas `scheduler.rs` and `formatTimeFromIso` represent workday wall-clock timestamps as `YYYY-MM-DDTHH:MM:00Z`. As a result, clocking in at `08:47` in Brazil yielded `expected_exit_at = 21:11` (+3h error) and rolled `today_date()` to tomorrow at `21:00` local time.

### Requirements
- **REQ-TZ-01**: Add `ClockPort::local_wall_now(&self) -> DateTime<Utc>` returning the machine's local wall-clock naive date/time projected onto `Utc` in `SystemClock` (`chrono::Local::now().naive_local().and_utc()`), while `FakeClock` supports configurable `local_offset_min` (default `0` so existing deterministic tests remain stable, plus explicit `-180` Brazil offset tests).
- **REQ-TZ-02**: `ClockPort::today_date()`, `punch_timecard`, live `actual_work_min` / `expected_exit_at`, Auto-DND evaluation, and workday orchestration MUST use `local_wall_now()` so wall-clock times match the user's local clock across all timezones.

---

## 2. Living Workday Orchestration & Live Non-Punitive Timecard

- **REQ-LIVE-01 (`auto_orchestrate_workday` Preference)**:
  - Add `auto_orchestrate_workday: bool` (default `true`) to `WorkdaySettings` (SQLite Migration `006_v050_living_workday.sql`).
  - When enabled:
    - **`ClockIn` (`Entrada`)**: marks `planned` non-meeting blocks with `end_at <= local_wall_now` as `skipped`, loads the current/next `planned` focus block (`Pomodoro` / `Triage`), and **starts the timer automatically (`Running`)**.
    - **`LunchOut` (`Saída Almoço`)**: pauses any running focus timer and loads the `Lunch` block if present.
    - **`LunchIn` (`Volta Almoço`)**: marks elapsed morning/lunch blocks (`end_at <= local_wall_now`) as completed/skipped, loads the next afternoon `planned` focus block, and **starts the timer automatically**.
    - **`ClockOut` (`Saída`)**: stops/clears the active timer (`Idle`), finalizes `actual_work_min` and `balance_min`, and hides the native `mini-widget` window.
- **REQ-LIVE-02 (Live Worked Counter & Minute Tick)**:
  - Compute live elapsed work minutes dynamically (`session.live_worked_min(local_wall_now)`) whenever `session.status` is `Working` or `Lunch`.
  - During `tick()`, whenever the wall-clock minute advances while `session.status == Working`, emit `cadence://timecard-updated` so `TimecardCard` updates `TRABALHADO / META` and its progress bar live without waiting for `Saída Almoço` or `Saída`.
- **REQ-LIVE-03 (Non-Punitive In-Progress Balance & `NOW` Marker)**:
  - While viewing today with `session.status` in `('working', 'lunch')` and `actual_work_min < target_work_min`, `TimecardCard` MUST render a calm focus progress badge **`Em andamento · faltam Xh Ym`** (`In progress · Xh Ym remaining`) + progress bar instead of a red `Déficit` badge.
  - Red `Déficit` is shown ONLY when `session.status === 'ended'` (or on a closed past workday) with `actual_work_min < target_work_min`.
  - `DailyTimeline` renders a **`NOW · HH:MM` (`AGORA`)** badge on the current time-window block when viewing today.

---

## 3. UI Cohesion: Single Mini-Widget, Complete Block i18n & Clean Header

- **REQ-UI-01 (No Duplicate Mini-Widget)**:
  - In Tauri desktop runtime (`'__TAURI_INTERNALS__' in window`), toggling the Mini-Widget controls **only** the native floating `mini-widget` OS window (`setMiniWidgetVisibility`) and MUST NOT render a second in-DOM `<FloatingMiniWidget>` inside the main dashboard window (in-DOM preview remains only for browser/Playwright non-Tauri mode).
- **REQ-UI-02 (100% Deterministic Block Title Localization)**:
  - Apply `localizeBlockTitle(..., locale)` across `ActiveTimerStrip.tsx` (`active_block_title`, `next_hint`, `upNextBlocks`), `FloatingMiniWidget.tsx` (`active_block_title`, `next_hint`, `upNextBlocks`), and `DailyTimeline.tsx` so strings like `Break · Water` and `Break · Water + Stretch` never leak in `pt-BR`, `es`, or `it`.
- **REQ-UI-03 (Clean HeaderBar)**:
  - Move the dev/test Alert Preview buttons (`Preview Toast` / `Preview Calm Break`) out of `HeaderBar` and into `SettingsModal -> Notifications & DND`, decluttering the primary header bar.

---

## 4. Retroactive Timecard Fix, Multi-Day Timeline & Workday Map

- **REQ-FIX-01 (`adjust_timecard` `HH:MM` + `0m` Target + Prefill)**:
  - `CadenceAppService::adjust_timecard` accepts both `HH:MM` / `HH:MM:SS` (resolved on `input.workday_date`) and full RFC3339 timestamps, and sets `target_work_min = 0` on non-workdays (`!settings.is_workday`), holidays, and `time_off_entries`.
  - `AdjustTimecardModal.tsx` extracts Tauri `{ code, message }` errors cleanly and fetches/prefills existing punches via `get_day_overview(workdayDate)` whenever `workdayDate` changes.
- **REQ-DAY-01 (Multi-Day Dashboard Navigation — `get_day_overview`)**:
  - Date navigator (`◀`, `<input type="date">`, `▶`, `Today`, `Workday Map`) in `DailyTimeline.tsx` drives both `DailyTimeline` and `TimecardCard` for any past date (punches, completed blocks, balance, 1-click `Adjust`) or future date (synced calendar meetings, deterministic planned blocks, holiday/time-off banners, local/external event creation).
- **REQ-MAP-01 (Monthly Workday Map — `get_workday_map` & `set_tracking_start_date`)**:
  - Mon–Sun monthly calendar grid accessible in 1 click from `TimecardCard` / `DailyTimeline` (`WorkdayMapModal.tsx`) and embedded in `ReportsModal` (`Monthly` tab).
  - Resolves `effective_start_date` from `ui_preferences["tracking_start_date"]` (editable inline as **"Journey Start Date / Início da Jornada"**) or global `MIN(workday_date)` across all recorded sessions (supporting mid-month start dates!).
  - Classifies each day into `pre_tracking`, `missing_punch` (past workday `>= effective_start_date` without punches), `on_target`, `overtime`, `deficit`, `in_progress`, `holiday`, `vacation`, `day_off`, `weekend`, or `future`, with 1-click navigation or punch adjustment.

---

## 5. CI Pipeline & Runtime Code Flow Efficiency

- **REQ-CI-01 (`.github/workflows/ci.yml`)**: Default-branch (`main` / PR) verification & cache warmer (`pnpm`, `swatinem/rust-cache@v2`, `mozilla-actions/sccache-action@v0.0.9`) with `concurrency: cancel-in-progress: true`.
- **REQ-CI-02 (`.github/workflows/release.yml`)**: Single `dist/` frontend build uploaded once in `prepare`; `windows` and `linux` matrix jobs consume `dist/` without Node/`pnpm`/`tsc`/`vite` (`--config '{"build":{"beforeBuildCommand":""}}'`); `macos` runs strictly on-demand via `workflow_dispatch`.
- **REQ-PERF-01**: 15s TTL in-memory DND cache in `RuntimeState` (invalidated immediately on mutations) + `get_bootstrap_state()` SQLite query deduplication + System Tray icon/tooltip diffing + lazy `useTasks(activeTab === 'tasks')` in `DemandHubPanel.tsx`.
