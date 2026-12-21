# 01 — Product Requirements Document (PRD)

## 1. Problem Statement
Knowledge workers managing multiple accounts/calendars (e.g., Google + Outlook across clients or teams) and synchronous chat tools (Slack) face three coupled problems:
1. **Fragmented Capacity Visibility**: Meetings across separate calendars hide how many real, uninterrupted focus blocks exist in a workday.
2. **Physiological Neglect**: Hydration, lunch, coffee, snacks, and posture/stretch breaks are routinely skipped under meeting pressure or deep-work inertia.
3. **Reactive Interruption Loop**: Answering chat pings immediately destroys focus, while ignoring them creates anxiety and unfair response ordering.

## 2. Core Hypothesis
**If** we provide a lightweight, local-first desktop app that aggregates multiple calendars (Google + Outlook), auto-schedules Pomodoro focus blocks and physiological breaks into free slots (v1), and later triages Slack requests into a strict FIFO queue assisted by local AI (v2), **then** the user will sustain a healthier workday with fewer reactive interruptions, **measured by** >= 80% weekly adherence to scheduled wellness breaks and >= 4/5 workdays planned in-app.

## 3. Target Audience & Evolution
- **Phase 1 (Immediate)**: Single user on Windows (personal daily driver). Zero cloud backend, local SQLite database, local OAuth PKCE / ICS adapters.
- **Phase 2 (Future)**: Productizable cross-platform desktop app (Windows, macOS, Linux) distributed to other knowledge workers without rewriting the core domain.

## 4. Linear SemVer Roadmap & Phased Scope

### `v0.1.0` (`alpha` → stable) — Core Daily Habit & Read-Only Calendars
- **Workday Configuration & Overtime Guardrail**: Configurable start/end hours (e.g., `09:00–18:00`), active workdays (Mon–Fri), Pomodoro intervals (default 25/5/15), wellness break targets (water, lunch, coffee, snack, stretch), and an **Overtime Guardrail** — at workday end, prompts to either Wind-Down or explicitly authorize capped overtime (logged locally in SQLite).
- **Daily Timecard & Hour Balance**: Explicit workday punches (`Clock-In`, `Lunch Out`, `Lunch In`, `Clock-Out`) with live calculation of worked hours vs. daily target, lunch duration delta (flagging overrun beyond the configured allowance), dynamically adjusted expected exit time, and daily hour balance (`deficit` / `on target` / `overtime`).
- **Multi-Calendar Read-Only Sync**: Connect multiple Google Calendar and Outlook/Microsoft 365 accounts (OAuth 2.0 PKCE + ICS URL fallback), plus **local-only** event creation and **local-only** meeting hide in SQLite (no external calendar write scopes yet).
- **Daily Timeline Auto-Scheduler**: Automatically places Pomodoro blocks and wellness anchors around busy calendar events.
- **Desktop UX**: System Tray icon with live countdown, unobtrusive always-on-top floating mini-widget, native OS notifications, and a Daily Dashboard window.
- **Meeting-Safe / Auto-DND**: Automatically silences non-urgent alerts and hides/collapses the floating mini-widget during `busy` calendar blocks (or via manual `Ctrl+Alt+D` toggle) to protect screen-sharing and calls.
- **Smart Snooze & End-of-Day Wind-Down**: Quick `+5m` / `+10m` snooze on Pomodoro or break transitions to respect deep flow, plus a 30-second End-of-Day summary card showing wellness adherence and tasks rolling over to tomorrow.
- **Zero-Friction Onboarding (< 60s)**: Opens ready to run Pomodoro + wellness breaks in 1 click without requiring OAuth or Ollama setup upfront; integrations connect progressively.

### `v0.2.0` (`beta` → stable) — Analytics, Resilience, i18n & Local AI
- **Daily & Monthly Reports (Local Analytics & Export)**: Consolidated local reports powered by SQLite — **Daily** breakdown (worked vs. target hours, balance, lunch delta, time split by category, Pomodoros, wellness adherence, activity/task log) and **Monthly** summary (cumulative hour bank, total worked hours, average wellness adherence, day-by-day timesheet respecting holidays) with local **CSV** and **Markdown** export.
- **Portable Backup, Import & Export (Settings & Timecard)**: Export and import versioned JSON bundles covering settings (`workday_settings`, custom `holidays`, `ai_agent_skills`) and timecard history (`workday_sessions`, `wellness_daily_logs`, `overtime_logs`) with `Merge` or `Replace` mode and strict schema validation. **Security invariant**: OAuth tokens and PATs stored in OS Keychain are **never** exported.
- **Multi-Language Support (i18n)**: Instant zero-restart switching across **Portuguese (`pt-BR`)**, **English (`en`)**, **Spanish (`es`)**, and **Italian (`it`)**, with OS locale auto-detection on first run and the active locale forwarded to Local AI prompts.
- **Automatic Public Holidays**: Yearly one-time sync from trusted public APIs (**BrasilAPI** for BR national holidays and **Nager.Date** for international support), cached locally in SQLite for offline use, plus manual municipal/state holiday overrides so the app automatically suppresses workday alerts on holidays.
- **Local AI Hook & Customizable Skills**: Local LLM adapter (Ollama / OpenAI-compatible) with editable Markdown skills (`~/.cadence/skills/*.md`) for smart break rescheduling when meetings shift, with hard 3s timeout and 100% deterministic fallback.

### `v0.3.0` (`beta` → stable) — Connected Dev, Demand Hub & External Calendar Writes
- **Optional External Calendar Writes**: Opt-in write scopes allowing direct creation of external events (`createEvent`) and organizer-notifying RSVP responses (`respondToEvent`) on Google Calendar and Outlook/Microsoft 365 (strictly Human-in-the-Loop).
- **Messaging Connectors**: Slack (mentions, DMs, saved items) via pluggable `MessagingProvider` interface (extensible to Teams, Discord, Email).
- **Task & Dev Connectors**: Multi-account **GitLab** (self-hosted + cloud: Issues, MRs, CI/CD pipeline health), **GitHub** (cloud + Enterprise: Issues, PRs, Actions status), and **ClickUp** (assigned tasks, due dates, priorities, auto-correlation with MRs/PRs) via pluggable `TaskProvider` interface — allowing the user to bind Pomodoro focus blocks directly to active tasks.
- **Strict FIFO Demand Queue**: Incoming requests are timestamped and ordered by arrival, showing wait time and requester.
- **Triage Blocks**: Dedicated timeline blocks to process the FIFO queue sequentially without breaking focus during Pomodoro cycles.
- **Local AI Triage & Reply Assistant**: Pulls thread context + your current calendar availability + GitLab/GitHub/ClickUp task status locally to generate **2–3 editable reply options** (e.g., Quick ETA, Technical Update, Clarify). The user can **send directly to Slack** from the app (strict Human-in-the-Loop — never auto-sent) or copy to clipboard, without sending private messages to external cloud LLMs.

### `v1.0.0` (`rc` → official) — Productization & Signed Packaging
- Signed installers (Windows `.msi`/`.exe`, macOS `.dmg` universal, Linux `.AppImage`/`.deb`) with `SHA256SUMS.txt`.
- Official OAuth app verification (`Cadence` branding) and stable schema/backup v1.0 compatibility guarantee.

## 5. Explicit Non-Goals (`v0.1.0`)
- No cloud backend, user accounts, or multi-tenant infrastructure.
- No **external** calendar writes or organizer-notifying RSVP calls (`v0.1.0` keeps external calendars read-only; local-only event creation and local-only meeting hide are supported; external writes ship in `v0.3.0`).
- No Slack, GitLab, GitHub, or ClickUp sync yet (interfaces stubbed cleanly for `v0.3.0`).
- No mobile companion app or team-wide analytics.
- No mandatory cloud LLM API keys (all AI features must run locally or degrade gracefully to deterministic rules).

## 6. Key User Stories & Acceptance Criteria (v1)

| ID | User Story | Acceptance Criteria |
|---|---|---|
| **US-01** | As a user, I want to configure my workday hours, Pomodoro cadence, and wellness breaks (water, lunch, coffee, snack, stretch) so my day reflects my healthy routine. | Settings persist in local SQLite; timeline recalculates immediately upon saving. |
| **US-02** | As a user, I want to connect multiple Google and Outlook calendars (read-only) so my meetings automatically block time in my daily plan. | Supports >= 2 distinct accounts per provider; events refresh every 15 min (and on-demand); private/busy blocks are respected without modifying external calendars. |
| **US-03** | As a user, I want the app to auto-fit Pomodoro and wellness breaks around my meetings so I don't manually reschedule my day. | Micro-breaks (water/stretch) attach to Pomodoro boundaries to avoid notification fatigue; fixed anchors (lunch/coffee/snack) shift within a configurable tolerance window if a meeting overlaps. |
| **US-04** | As a user, I want a System Tray timer and floating mini-widget so I can track my current block without keeping a full window open. | Mini-widget supports pause/resume/skip/complete; native OS notifications trigger on transitions; app consumes < 100MB RAM idle. |
| **US-05** | As a user, I want optional local AI assistance to rebalance my day when a surprise meeting appears so I still hit my health and focus goals. | Calls local Ollama/OpenAI-compatible endpoint with JSON schema; if offline or > 3s timeout, seamlessly falls back to deterministic rule engine. |

## 7. Success Metrics & Guardrails
- **Primary KPI**: >= 80% completion rate of scheduled wellness breaks over 2 consecutive weeks.
- **Primary KPI**: >= 4 of 5 workdays actively tracked in-app.
- **Guardrail (Notification Fatigue)**: If > 50% of wellness alerts are dismissed without action during Week 1–2, consolidate micro-breaks into Pomodoro intervals before starting v2.
