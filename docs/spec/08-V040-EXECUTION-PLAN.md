# Cadence Execution Plan — `v0.3.0` NSIS Fix & `v0.4.0` Multi-Agent Wave Plan

## Part 1: Immediate Pre-Push Patch for `v0.3.0` (NSIS + Startup Race + Block Title i18n)
- **Files**: `src-tauri/tauri.conf.json`, `src-tauri/src/presentation/tray.rs`, `src-tauri/src/lib.rs`, `src/hooks/useCadenceData.ts`, `src/hooks/useI18n.ts`, `src/features/DailyTimeline.tsx`, `src/features/FloatingMiniWidget.tsx`, `docs/releases/v0.3.0.md`, `CHANGELOG.md`.
- **Actions**:
  1. Add explicit `bundle.windows.nsis` (`installMode: "currentUser"`, `displayLanguageSelector: false`) and `"visible": false` on `main` window in `src-tauri/tauri.conf.json`.
  2. Call `app.manage(service.clone())` first in `src-tauri/src/lib.rs`, then show `main` window; ensure clean `Quit` / `WM_CLOSE` shutdown of `main` + `mini-widget` without blocking NSIS.
  3. Add bounded retry (`retry: 3, retryDelay: 250`) to `useBootstrapState` and `localizeBlockTitle` across `useI18n.ts`, `DailyTimeline.tsx`, and `FloatingMiniWidget.tsx` (all 4 locales).
  4. Re-run `pnpm run check`, `pnpm test`, `pnpm run test:e2e`, and Docker Rust CI.
  5. Commit on `main` before tagging `v0.3.0`.

---

## Part 2: `v0.4.0` Multi-Agent Wave DAG

### Wave 0 — Version Bump (`0.4.0-beta.1`)
- Run `node scripts/bump-version.mjs 0.4.0-beta.1` and verify parity.

### Wave 1 — Schema Migration & Typed IPC Contracts (Sequential, Main Agent)
- **Owned files**: `src-tauri/migrations/005_v040_timecard_adjustments_and_time_off.sql`, `src-tauri/src/infrastructure/db/**`, `src/api/cadenceClient.ts`.
- **Deliverables**:
  - Migration `005` (`work_sessions.adjustment_reason`, `time_off_entries` table) + `.bak.4` snapshot test.
  - `TimeOffRepo` + `WorkSessionRepo::adjust_punches`.
  - 5 new typed IPC commands in `cadenceClient.ts` + in-memory mock implementations:
    - `adjust_timecard`
    - `list_time_off`
    - `save_time_off`
    - `delete_time_off`
    - `check_for_updates`

### Wave 2 — Parallel Feature Implementation (Disjoint File Globs)
- **Worker A (`v0.4.0 Rust Core & Updater Engineer`)**:
  - Allowed globs: `src-tauri/src/domain/**`, `src-tauri/src/application/**`, `src-tauri/src/infrastructure/adapters/**`, `src-tauri/src/presentation/**`, `src-tauri/src/lib.rs`.
  - Deliverables: `domain/updater.rs` (SemVer compare), `domain/timecard.rs` (punch adjustment validation), `domain/reports.rs` & `domain/dnd.rs` (`time_off_entries` 0m target & alert suppression), `infrastructure/adapters/github_releases.rs` (PAT-aware update check), `backup.rs` parity, and 5 new Tauri commands + Rust tests.
- **Worker B (`v0.4.0 React UI & A11y Engineer`)**:
  - Allowed globs: `src/App.tsx`, `src/components/**`, `src/features/**`, `src/hooks/**`, `src/tests/**`.
  - Deliverables: `AdjustTimecardModal.tsx` (wired to `TimecardCard` & `ReportsModal`), Vacation & Day-Off CRUD in `SettingsModal` (`Holidays & Time Off` tab), `UpdateBanner` in `HeaderBar` + manual check button in `Preferences`, 4-locale i18n, and strict Triple AAA Vitest suites (`timecard-adjustment.test.tsx`, `time-off-and-updater.test.tsx`).

### Wave 3 — Adversarial Critic & E2E Gate (Read-Only on App Code, Write-Only on `tests/e2e/**`)
- Audit all 5 binary gates (pure domain, single IPC seam, OS Keychain isolation, 54-command parity, Triple AAA).
- Add Playwright E2E tests for retroactive timecard adjustment, Vacation/Day-Off creation + 0m report target + alert suppression, and Update Banner display.

### Wave 4 — Release Finalization (`0.4.0`)
- Atomic bump to `0.4.0`, `CHANGELOG.md`, `docs/releases/v0.4.0.md`, full verification suite.
