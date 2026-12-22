# Cadence `v0.5.0` Execution Plan — Multi-Agent Wave DAG

## Wave 0 — Version Bump (`0.5.0-beta.1`) & Zero-Duplication CI Workflows
- **Owned files**: `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, `CHANGELOG.md`, `.github/workflows/ci.yml`, `.github/workflows/release.yml`.
- **Deliverables**:
  - Atomic version bump to `0.5.0-beta.1`.
  - Create `.github/workflows/ci.yml` (warms `refs/heads/main` caches + `sccache`) and refactor `.github/workflows/release.yml` (single `dist/` artifact, zero Node/pnpm in OS matrix, `sccache`, macOS on-demand via `workflow_dispatch`).

## Wave 1 — Migration `006`, DB Helpers & Typed IPC Contracts (Sequential, Main Agent)
- **Owned files**: `src-tauri/migrations/006_v050_living_workday.sql`, `src-tauri/src/infrastructure/db/**`, `src/api/cadenceClient.ts`.
- **Deliverables**:
  - Migration `006` (`ALTER TABLE settings ADD COLUMN auto_orchestrate_workday INTEGER NOT NULL DEFAULT 1 CHECK (auto_orchestrate_workday IN (0, 1))`) + `.bak.5` pre-migration backup test.
  - `SettingsRecord.auto_orchestrate_workday`, `TimecardRepo::first_recorded_session_date()`, `TimeOffRepo::list_overlapping_range(start_date, end_date)`.
  - Extend `src/api/cadenceClient.ts` with `WorkdaySettings.auto_orchestrate_workday`, `DayOverview`, `WorkdayCellStatus`, `WorkdayMapDay`, `WorkdayMap`, and 3 new IPC commands (`get_day_overview`, `get_workday_map`, `set_tracking_start_date` — **57** total commands) + full in-memory mocks (including live orchestration on `punchTimecard`).

## Wave 2 — Parallel Feature Implementation (Strictly Disjoint Write Globs)
- **Worker A (`v0.5.0 Rust Core, Living Workday & Runtime Efficiency Engineer`)**:
  - Allowed globs: `src-tauri/src/domain/**`, `src-tauri/src/application/**`, `src-tauri/src/infrastructure/adapters/**`, `src-tauri/src/presentation/**`, `src-tauri/src/lib.rs`.
  - Deliverables:
    1. `ClockPort::local_wall_now()` (`SystemClock` local wall-clock + `FakeClock::with_local_offset_min`) fixing `-03:00` expected exit (`18:11` vs `21:11`) and late-night date rollover.
    2. Living Workday orchestration in `punch_timecard` (`ClockIn` skips elapsed blocks & auto-starts focus; `LunchOut` pauses & loads Lunch; `LunchIn` auto-starts afternoon focus; `ClockOut` stops timer & hides mini-widget) + live minute-by-minute `actual_work_min` updates in `tick()`.
    3. Fix `adjust_timecard` (`HH:MM` + RFC3339 support, `0m` target on non-workdays/holidays/time-off).
    4. Pure domain `build_workday_map(...)` + `get_day_overview`, `get_workday_map`, `set_tracking_start_date` wired across `services.rs`, `commands.rs`, `lib.rs` (57 commands).
    5. 15s DND cache in `RuntimeState`, `get_bootstrap_state()` deduplication, and System Tray icon/tooltip diffing (`tray.rs`).
- **Worker B (`v0.5.0 React UI, Cohesive UX & Workday Map Engineer`)**:
  - Allowed globs: `src/App.tsx`, `src/components/**`, `src/features/**`, `src/hooks/**`, `src/tests/**`.
  - Deliverables:
    1. Non-punitive in-progress `TimecardCard` (`Em andamento · faltam Xh Ym` + live progress bar while working/lunch; red `Déficit` only when ended/past).
    2. Single mini-widget rule (skip in-DOM preview when `'__TAURI_INTERNALS__' in window`), 100% `localizeBlockTitle` coverage in `ActiveTimerStrip.tsx` & `FloatingMiniWidget.tsx`, `NOW · HH:MM` badge in `DailyTimeline.tsx`, and relocate Alert Previews from `HeaderBar` into `SettingsModal -> Notifications & DND` + toggle for `auto_orchestrate_workday` in `SettingsModal -> Workday`.
    3. Fix `AdjustTimecardModal.tsx` (`{ code, message }` error extraction + auto-prefill on date change via `useDayOverview`).
    4. Multi-day navigator (`◀`, date picker, `▶`, `Today`, `Workday Map`) on `DailyTimeline.tsx` updating Timeline + `TimecardCard` for past & future dates.
    5. `WorkdayMapModal.tsx` / `WorkdayMapGrid.tsx` (Mon–Sun calendar, `Journey Start Date` inline picker, missing-punch highlights, 1-click navigate or adjust) + `ReportsModal` Monthly integration + lazy `useTasks` in `DemandHubPanel.tsx` + 4-locale i18n + strict Triple AAA Vitest suites.

## Wave 3 — Adversarial Critic & Playwright E2E Gate
- Audit all 5 binary gates (57/57 IPC parity, pure domain, single IPC seam, OS Keychain isolation, Triple AAA) + zero `"Break · Water"` leaks in non-English locales + timezone math (`-03:00`).
- Extend `tests/e2e/cadence.spec.ts` with `Cadence v0.5.0 E2E` covering:
  1. Clock-In living orchestration (timer auto-starts, non-punitive `In progress` badge instead of red deficit, zero English `Break · Water` leaks when switched to `PT-BR`).
  2. Multi-day timeline navigation (past & future day preview) + `Workday Map` mid-month `Journey Start Date` + clicking a `Missing Punch` day to adjust `HH:MM` punches.

## Wave 4 — Release Finalization (`0.5.0`)
- Atomic bump to `0.5.0`, `CHANGELOG.md`, `docs/releases/v0.5.0.md`, full verification suite.
