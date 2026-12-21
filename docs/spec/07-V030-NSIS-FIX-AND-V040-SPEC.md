# Cadence Specification — `v0.3.0` NSIS Hotfix & `v0.4.0` Timecard Adjustment, Time-Off & Release Update Checker

**Status:** Approved Scope Contract  
**Owner:** Product & Engineering (`com.ferreccio.cadence`)  
**Target Releases:**
- **`v0.3.0` (pre-push patch):** Windows NSIS Clean Shutdown, Uninstall & In-Place Upgrade Fix
- **`v0.4.0` (next milestone):** Manual/Retroactive Timecard Adjustments, Vacation & Day-Off Management, and Lightweight GitHub Release Update Checker

---

## 1. Scope A (`v0.3.0` Pre-Push): Windows NSIS Uninstall & Upgrade Fix

### Problem Statement
Windows users cannot uninstall or upgrade Cadence via the NSIS installer even when running as Administrator (`Insufficient permissions to close Cadence` / `Failed to kill Cadence`).

### Root Cause (Repo-Grounded)
1. `src-tauri/tauri.conf.json` omits `bundle.windows.nsis` configuration (`installMode: "currentUser"`, `displayLanguageSelector: false`, clean upgrade behavior).
2. Hidden/background windows (`mini-widget` + system tray) or an elevated/mismatched process token cause NSIS `FindWindow` / `WM_CLOSE` to fail or hang when Cadence does not terminate cleanly on OS close signals.

### Requirements
- **REQ-NSIS-01**: Configure `bundle.windows.nsis` explicitly in `src-tauri/tauri.conf.json` with `installMode: "currentUser"` (eliminates Admin/UIPI permission mismatch between per-user process and elevated uninstaller).
- **REQ-NSIS-02**: Ensure the main window and tray icon provide an explicit, clean `Quit Cadence` path (`app.exit(0)`) and respond cleanly to OS termination signals (`WM_CLOSE` / `RunEvent::ExitRequested`) without leaving orphaned `mini-widget` or WebView2 child processes.
- **REQ-NSIS-03**: Support silent in-place upgrades over existing per-user installations without requiring manual uninstall first.

### Acceptance Criteria
- Installing `v0.3.0` over `v0.2.0` (or uninstalling `v0.3.0` via Windows Apps & Features) succeeds without Administrator elevation and without `Insufficient permissions` or `Failed to kill Cadence` errors.
- `tauri.conf.json` validates against the Tauri v2 schema and `cargo test` / `pnpm run check` pass.

### 1.2 Startup State Race Condition Fix (`state not managed for field 'service'`)
- **REQ-BOOT-01**: In `src-tauri/tauri.conf.json`, set `main` window `"visible": false`; in `src-tauri/src/lib.rs`, call `app.manage(service.clone())` **before** `seed_skills_to_home_dir()`, `setup_tray()`, and `register_global_shortcuts()`, then call `main_window.show()` immediately after `app.manage(...)`.
- **REQ-BOOT-02**: In `src/hooks/useCadenceData.ts`, configure `useBootstrapState` with bounded retry (`retry: 3`, `retryDelay: 250`) as defense-in-depth so transient startup timing never surfaces an error screen.

### 1.3 Deterministic Schedule Block Title Localization (4 Locales)
- **REQ-I18N-01**: Add `localizeBlockTitle(title, t)` in `src/hooks/useI18n.ts` and apply it in `DailyTimeline.tsx` and `FloatingMiniWidget.tsx` so deterministic scheduler titles (`Break · Water`, `Break · Water + Stretch`, `Break · Stretch`, `Short Break`, `Long Break`, `Lunch Break`, `Morning Triage`, `Afternoon Triage`) render in the active locale (`en`, `pt-BR`, `es`, `it`) while leaving user-created and external calendar titles untouched.

---

## 2. Scope B (`v0.4.0`): Timecard Adjustment, Vacation & Day-Off Management

### 2.1 Manual & Retroactive Timecard Adjustment
- **REQ-TC-01**: Users can edit any punch timestamp (`clock_in`, `lunch_out`, `lunch_in`, `clock_out`) for **today or any past date** (`YYYY-MM-DD`, cannot be in the future) via an accessible `AdjustTimecardModal` triggered from `TimecardCard` (today) and `ReportsModal` (past dates).
- **REQ-TC-02**: Users can optionally provide a free-text `adjustment_reason` (max 200 chars, treated as untrusted text).
- **REQ-TC-03**: Domain validation (`domain/timecard.rs`) enforces chronological order (`clock_in <= lunch_out <= lunch_in <= clock_out` for present fields) and recalculates `lunch_delta_min`, `expected_exit`, `worked_min`, and `balance_min` deterministically.
- **REQ-TC-04**: Persistence stores `adjustment_reason` and `updated_at` on `work_sessions` (SQLite Migration `005_v040_timecard_adjustments_and_time_off.sql`). Adjusted days display a subtle `Adjusted` badge in `TimecardCard` and `ReportsModal`.

### 2.2 Vacation & Day-Off (`time_off_entries`)
- **REQ-TO-01**: Introduce `time_off_entries` table in Migration `005`:
  - `id TEXT PRIMARY KEY`
  - `kind TEXT NOT NULL CHECK (kind IN ('vacation', 'day_off'))`
  - `start_date TEXT NOT NULL` (`YYYY-MM-DD`)
  - `end_date TEXT NOT NULL` (`YYYY-MM-DD`, `CHECK (end_date >= start_date)`)
  - `label TEXT NOT NULL`
  - `created_at TEXT NOT NULL`
- **REQ-TO-02**: `vacation` supports multi-day date ranges (`start_date`..`end_date` inclusive); `day_off` supports single-day (or range) compensatory off / abono.
- **REQ-TO-03**: **Bank of Hours & Reports**: Any date covered by a `vacation` or `day_off` entry has **`target_work_min = 0`** in `DailyReport` and `MonthlyReport` (identical to holidays), so it never creates a negative balance/deficit.
- **REQ-TO-04**: **Alert Suppression & DND**: On a `vacation` or `day_off` date, Tier 2/3 wellness & Pomodoro alerts are automatically suppressed and a calm banner is displayed on the Dashboard (same pattern as holiday suppression).
- **REQ-TO-05**: **UI**: Manage Vacation & Day-Off entries in `Settings -> Holidays & Time Off` tab (list, add Vacation range or Day Off, delete), localized in all 4 locales (`en`, `pt-BR`, `es`, `it`).
- **REQ-TO-06**: **Backup Parity**: `export_backup` / `import_backup` includes `time_off_entries` and `work_sessions.adjustment_reason` (strictly secret-free).

---

## 3. Scope C (`v0.4.0`): Lightweight GitHub Release Update Checker

### Requirements
- **REQ-UPD-01**: Pure domain SemVer comparator (`domain/updater.rs`) compares `current_version` against `latest_tag` (ignoring leading `v`, handling prereleases per SemVer 2.0.0).
- **REQ-UPD-02**: `UpdateCheckAdapter` calls `GET https://api.github.com/repos/fabioferreccio/cadence/releases/latest` (10s timeout, `User-Agent: Cadence/<version>`).
  - If a GitHub PAT account is connected in OS Keychain (`pat:{id}:token`), attaches `Authorization: Bearer <token>` (works seamlessly for private repositories).
  - Otherwise sends an unauthenticated request (works seamlessly if the repository becomes public).
  - On `404` / `401` / network offline, fails silently (`status: "unavailable"`) without blocking startup or showing error toasts.
- **REQ-UPD-03**: Non-intrusive check runs once on startup (or manually via `Settings -> Preferences -> Check for updates`).
- **REQ-UPD-04**: When `update_available == true`, displays a dismissible banner in `HeaderBar` with the new version, truncated release notes preview, and a **"Download Release"** button that opens `html_url` in the system browser.

---

## 4. Explicit Non-Goals
- **No** automatic binary download/install or Ed25519 signing (`tauri-plugin-updater`) in `v0.4.0` (deferred until repository/releases are public).
- **No** medical leave / half-day / multi-level approval workflows in `v0.4.0` (only `vacation` and `day_off`).
- **No** full immutable audit-log table for punch edits in `v0.4.0` (only `adjustment_reason` + `updated_at` on `work_sessions`).
- **No** cloud sync of time-off or adjustments — 100% local-first SQLite WAL.
