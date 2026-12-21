# Cadence

[![License: MIT](https://img.shields.io/badge/License-MIT-emerald.svg)](LICENSE)
[![Tauri v2](https://img.shields.io/badge/Tauri-v2-blue.svg)](https://v2.tauri.app/)
[![React 19](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)

**Cadence** (`com.ferreccio.cadence`) is a lightweight, **local-first**, cross-platform desktop workday companion built with **Tauri v2 (Rust) + React 19 + TypeScript (strict) + Tailwind CSS + SQLite WAL**.

It combines an authoritative Pomodoro & wellness scheduler, timecard & bank-of-hours tracking, meeting-safe Auto-DND, local-only analytics, optional loopback Local AI (Ollama / LM Studio), multi-provider calendars, and a collapsible Dev & Slack Demand Hub — while keeping all personal data in local SQLite and all credentials isolated in your OS Keychain.

---

## Key Features (`v0.3.0`)

- **Daily Habit & Timecard (`v0.1.0`)**:
  - Authoritative Rust monotonic timer (`ClockPort`) with floating mini-widget, system tray, and global shortcuts.
  - Timecard punches (`Clock In`, `Lunch Out`, `Lunch In`, `Clock Out`, `Reopen`), overrun delta tracking, expected exit time, capped overtime authorization, and sleep-gap resolution.
  - Hydration & stretch wellness counters bundled into breaks, plus automatic Meeting-Safe **Auto-DND** that suppresses Tier 2/3 alerts during busy calendar meetings.
  - Read-only calendar sync (Google Calendar OAuth PKCE, Outlook/M365 OAuth PKCE, and ICS feeds).
- **Analytics, Resilience, i18n & Local AI (`v0.2.0`)**:
  - Daily & Monthly local SQLite reports with KPIs, segmented time-distribution bar, formula-safe RFC 4180 CSV export, and Markdown clipboard export.
  - Public holiday sync (BrasilAPI / Nager.Date) + custom municipal holidays with `0m` daily target and alert suppression.
  - Decoupled UI language (`en`, `pt-BR`, `es`, `it`) and `country_code`, Dark & WCAG 2.2 AA Light themes, and secret-free JSON backup export/import (`Merge` / `Replace`).
  - Optional loopback-only **Local AI** (Ollama / LM Studio) with 3s timeout, silent deterministic fallback, `<untrusted_input>` sandboxing, and built-in Markdown AI Skills editor.
- **Connected Dev, Demand Hub & Opt-In External Calendar Writes (`v0.3.0`)**:
  - Collapsible 3rd-column **Demand Hub** with strict oldest-first **Slack FIFO** queue and **Human-in-the-Loop** AI reply drafting (3 localized options, editable before explicit `Send to Slack`).
  - Multi-account **GitLab** (including self-hosted), **GitHub** (including Enterprise), and **ClickUp** task connectors with CI pipeline status, `CU-XX` auto-correlation, manual link/unlink, AI triage ranking, and `Bind to Pomodoro`.
  - Opt-in **External Calendar Writes** (`accounts.write_enabled` disabled by default) for creating external events and RSVPing (`Going ✓` / `Decline & Notify`) on Google Calendar and Outlook/M365.

---

## Architecture & Security

- **Clean Architecture / DDD in Rust**: `src-tauri/src/domain/` is 100% pure (zero Tauri, SQLite, HTTP, keyring, or Tokio imports).
- **Single IPC Seam**: All frontend-to-backend calls go exclusively through `src/api/cadenceClient.ts`.
- **OS Keychain Secret Isolation**: OAuth tokens and PATs live exclusively in the OS Keychain (`keyring`). Secrets are never written to SQLite, logs, error messages, or exported JSON backups.
- **Untrusted Input Boundary**: External calendar titles, Slack messages, and PR/MR/ClickUp content are treated strictly as untrusted data and sandboxed inside `<untrusted_input>` tags before Local AI inference.

---

## Development

### Prerequisites
- **Node.js** `22+` & **pnpm** `10+`
- **Rust** `1.78+` (`rustfmt`, `clippy`) & Tauri v2 OS prerequisites

### Common Commands
```bash
# Install dependencies
pnpm install

# Run frontend + Tauri desktop app in dev mode
pnpm tauri dev

# Frontend verification
pnpm run check       # tsc --noEmit && eslint src tests scripts
pnpm test            # Vitest + React Testing Library (Triple AAA)
pnpm run build       # Production Vite bundle
pnpm run test:e2e    # Playwright E2E suite

# Rust verification (inside src-tauri/)
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test

# Version parity check across package.json, Cargo.toml, tauri.conf.json & CHANGELOG.md
node scripts/bump-version.mjs --check
```

---

## Documentation
- [Changelog](CHANGELOG.md)
- [Specifications & Roadmap](docs/spec/)
- [Architecture Decision Records (ADRs)](docs/adr/)
- [Release Notes](docs/releases/)

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.
