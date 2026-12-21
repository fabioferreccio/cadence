# 02 — Technical Architecture

## 1. Stack Selection (Lightweight & Cross-Platform)

| Layer | Technology | Rationale |
|---|---|---|
| **Desktop Shell** | **Tauri v2** (Rust) | Tiny binary (~10–15 MB), low idle RAM (~40–70 MB vs. Electron's 250+ MB), native System Tray, OS notifications, and secure OS keychain integration. |
| **Frontend UI** | **React 19 + TypeScript + Vite + Tailwind CSS + i18next** | Fast iteration, rich component ecosystem for timelines and floating mini-widgets, plus typed zero-restart i18n bundles (`pt-BR`, `en`, `es`, `it`) with active locale forwarded to `LocalAIProvider` prompts. |
| **Local Storage** | **SQLite** (via `tauri-plugin-sql` or Rust `rusqlite`) | Zero-setup local-first persistence, ACID transactions, instant startup, easy backup/export via sanitized versioned JSON (`Backup & Data` service never exports OS Keychain secrets). |
| **Secrets & Tokens** | **OS Keychain** (`keyring` crate / Windows Credential Manager) | Never store OAuth refresh tokens or API keys in plain text files or SQLite. |
| **Local AI Runtime** | **Ollama / LM Studio** (Local HTTP `localhost:11434` / OpenAI-compatible) | Zero cloud cost, 100% privacy for personal calendars and Slack messages, swappable small models (e.g., `llama3.2:3b`, `qwen2.5:3b`, `phi4-mini`). |

## 2. High-Level Component Architecture

```mermaid
flowchart TD
    subgraph UI["Frontend (React + TypeScript)"]
        Tray["System Tray Controller"]
        Widget["Floating Mini-Widget"]
        Dash["Daily Timeline & FIFO Dashboard"]
    end

    subgraph Core["Rust Core (Tauri v2 Backend)"]
        Engine["Pomodoro & Wellness Engine"]
        Scheduler["Deterministic Auto-Scheduler"]
        Queue["FIFO Demand Queue Manager (v0.3.0)"]
        AIRouter["Local AI Decision Router (v0.2.0)"]
        DB[("SQLite Local DB")]
        Vault["OS Keychain (OAuth Tokens)"]
    end

    subgraph Adapters["Pluggable Platform Adapters"]
        GCal["Google Calendar Adapter (OAuth PKCE / ICS)"]
        Outlook["Microsoft Graph Adapter (OAuth PKCE / ICS)"]
        Slack["Slack Adapter (Socket/Polling - v0.3.0)"]
        GitLab["GitLab Adapter (Issues & MRs - v0.3.0)"]
        GitHub["GitHub Adapter (Issues & PRs - v0.3.0)"]
        ClickUp["ClickUp Adapter (Tasks & Due Dates - v0.3.0)"]
        LocalLLM["Local AI Adapter (Ollama / OpenAI-Compat - v0.2.0)"]
    end

    UI <-->|Tauri IPC Commands & Events| Core
    Core --> DB
    Core --> Vault
    Scheduler --> AIRouter
    Queue --> AIRouter
    Core --> Adapters
```

## 3. Clean Adapter Interfaces (Extensibility)

To support multiple platforms and future productization without touching core business logic, all external integrations implement strict contracts:

1. **`CalendarProvider` Interface**:
   - `authenticate(accountId) -> AuthStatus`
   - `fetchEvents(accountId, startIso, endIso) -> CalendarSlot[]`
   - `createEvent(accountId, eventDraft) -> CalendarSlot` *(v0.3.0 optional write scope: direct creation on Google Calendar / Outlook; v0.1.0 supports local-only blocks in SQLite)*
   - `respondToEvent(accountId, externalId, rsvp: 'accepted' | 'declined' | 'tentative', notifyOrganizer: boolean) -> RsvpResult` *(v0.3.0 optional write scope, strictly Human-in-the-Loop; v0.1.0 supports local-only hide with zero write permissions)*
   - Implementations: `GoogleCalendarAdapter`, `MicrosoftGraphAdapter`, `IcsFeedAdapter` (read-only universal fallback for any calendar URL).
2. **`MessagingProvider` Interface (`v0.3.0`)**:
   - `pollDemands(accountId, sinceIso) -> DemandItem[]`
   - `fetchThreadContext(accountId, threadId) -> Message[]`
   - `sendReply(accountId, channelId, threadTs, text) -> DeliveryResult` *(strictly triggered by explicit user click — Human-in-the-Loop)*
   - `markProcessed(itemId) -> void`
   - Implementations: `SlackAdapter` (`v0.3.0` — Socket Mode / Web API `chat.postMessage`), future `TeamsAdapter`, `DiscordAdapter`, `EmailAdapter`.
3. **`TaskProvider` Interface (`v0.3.0`)**:
   - `fetchAssignedTasks(accountId) -> TaskItem[]`
   - `getTaskDetails(accountId, externalId) -> TaskItem`
   - `correlateTasks(devItems, clickupItems) -> TaskLink[]` *(auto-maps GitLab MRs & GitHub PRs to ClickUp tasks via branch/title/description ID patterns, with manual override in UI)*
   - Implementations: `GitLabAdapter` (supports multiple accounts & self-hosted instances: Issues, MRs, URLs, CI/CD pipeline status), `GitHubAdapter` (supports multiple accounts & Enterprise: Issues, PRs, GitHub Actions status), `ClickUpAdapter` (REST API v2 for assigned tasks, URLs & due dates), future `JiraAdapter` / `LinearAdapter`.
4. **`LocalAIProvider` Interface (`v0.2.0`)**:
   - `healthCheck() -> boolean`
   - `decide(taskType, structuredContextJson) -> StructuredDecisionJson`
   - Implementations: `OllamaAdapter`, `OpenAICompatibleLocalAdapter`, `NoOpDeterministicFallback`.

## 4. Local AI Decision Strategy & Customizable Skills

The embedded/local AI is **never** on the critical path for basic timer reliability. It acts as an **Advisory & Optimization Layer** powered by **specialized, user-editable Agent Skills** (persisted in SQLite `ai_agent_skills` and optionally loaded from `~/.cadence/skills/*.md`, refined and validated using the `/skill-creator` contract defined in `03-SCHEDULER-AND-AI-RULES.md` §4):
- **Agent 1 (`rebalancer` — `v0.2.0`)**: Evaluates calendar collisions with Lunch/Focus blocks and proposes the least disruptive shift as strict JSON.
- **Agent 2 (`slack_drafter` — `v0.3.0`)**: Reads Slack thread context + calendar availability + GitLab/GitHub/ClickUp status to generate 2–3 tone-calibrated reply options (Human-in-the-Loop).
- **Agent 3 (`task_triager` — `v0.3.0`)**: Ranks GitLab MRs & GitHub PRs (factoring CI pipeline failures) and ClickUp due dates to recommend which task fits the next Pomodoro block.
- **Latency & Timeout Guardrail**: Hard 3-second timeout for interactive UI decisions; automatic silent fallback to the deterministic scheduler if the local model is not running.

## 5. Multi-Window & System Tray Design
- **Main Window (Dashboard)**: Opens on demand from the System Tray; shows the unified daily timeline, calendar accounts, wellness progress, and (v2) FIFO queue.
- **Floating Mini-Widget**: Compact, borderless, always-on-top window (`~240x64px`) displaying current state (e.g., `Focus 18:42 | Next: Water + Stretch`), with 1-click Pause/Skip.
- **System Tray**: Displays live icon badge (Focus / Break / Meeting / Idle) and quick-action context menu.

## 6. Backend & Frontend Collaboration Contracts

> **Anti-Overengineering Note**: Cadence applies Clean Architecture and DDD principles directly inside the **Rust (Tauri v2)** core — **no NestJS, Redis, or BullMQ** is used for this local-first single-user desktop app.

### Backend (`src-tauri/src/` — 4-Layer Clean Architecture in Rust)
- `domain/`: Pure structs, Value Objects, invariants, Auto-Scheduler rules, and Timecard/Balance math. **Zero** Tauri, SQLite, or HTTP imports.
- `application/`: Use Cases (`StartFocusBlock`, `PunchTimecard`, `RebalanceDay`, `ExportBackup`) and Trait Ports (`CalendarProvider`, `TaskProvider`, `MessagingProvider`, `LocalAIProvider`, `ClockPort`, `SecretStore`).
- `infrastructure/`: SQLite WAL repositories (`rusqlite` + versioned migrations + pre-migration `.bak`), OS Keychain (`keyring`), OAuth 2.0 PKCE loopback server, HTTP clients (`reqwest`), and background Tokio sync tasks.
- `presentation/`: Thin Tauri IPC `#[tauri::command]` handlers, typed DTOs (`serde`), normalized structured errors (never leaking tokens/secrets), and event emitter (`cadence://*`).

### Single Source of Truth & Multi-Window Event Bus
The Rust core owns the authoritative monotonic timer (`Instant` + UTC target) and emits typed events so the **System Tray**, **Floating Mini-Widget**, and **Main Dashboard** never diverge:
- `cadence://timer-tick` (`state`, `remaining_sec`, `active_block_id`)
- `cadence://schedule-updated` (`workday_date`)
- `cadence://timecard-updated` (`workday_date`, `balance_min`, `lunch_delta_min`)
- `cadence://sync-status` (`account_id`, `status: 'syncing' | 'ok' | 'expired' | 'error'`)
- `cadence://sleep-gap-detected` (`gap_min`, `slept_at_utc`, `woke_at_utc`)

### Frontend (`src/` — React 19 + TypeScript Strict)
- **Typed IPC Client (`src/api/cadenceClient.ts`)**: Single seam wrapping all `invoke(...)` and `listen(...)` calls; zero raw Tauri calls inside UI components.
- **State Strategy**: **TanStack Query** manages backend-owned server/IPC state (invalidated by `cadence://*` events); lightweight local store handles ephemeral UI state only (filters, active modal tab, search box). No duplicate JS timer loops.
- **Design System & WCAG 2.2**: Headless accessible primitives (Radix UI or Base UI) for modals/tabs/popovers (focus trap, Escape close, ARIA labels), paired with Tailwind semantic tokens (Dark + WCAG AA Light contrast variants).
- **Decoupled Locale vs. Country**: `locale` (`pt-BR | en | es | it`) controls UI language and `Intl.DateTimeFormat`, while `country_code` (`BR | US | ES | IT`) independently governs holiday API sync.
- **Vertical-Slice TDD (Triple AAA)**: Vitest + React Testing Library tests grounded in typed `cadenceClient` fakes (no mock drift), structured strictly as `Arrange / Act / Assert` with `expect(...)` exclusively at the end.

## 7. Mandatory ADRs (3-Part ADR Gate)

Record these 3 concise ADRs under `docs/adr/` when bootstrapping the repository (each is hard to reverse, surprising without context, and reflects a real trade-off):
- **`ADR-001`: Tauri v2 + SQLite WAL** (instead of Electron / cloud DB) — minimizes idle RAM (`< 70 MB`) and keeps personal data strictly local-first.
- **`ADR-002`: OS Keychain Secret Isolation + Sanitized JSON Backups** — OAuth refresh tokens and PATs never enter SQLite or JSON exports.
- **`ADR-003`: Rust Core as Single Source of Truth + `cadence://*` Event Bus** — prevents timer drift and state desynchronization across Tray, Mini-Widget, and Dashboard.
