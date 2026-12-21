# Changelog

All notable changes to **Cadence** (`com.ferreccio.cadence`) are documented in this file.
This project adheres to [Semantic Versioning 2.0.0](https://semver.org/spec/v2.0.0.html) and [Conventional Commits](https://www.conventionalcommits.org/).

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
