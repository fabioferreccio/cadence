# Cadence — Project Scope & Architecture Pack

> **Official Product Name**: **Cadence** (`cadence` · Bundle ID: `com.ferreccio.cadence`)  
> **Type**: Local-First Cross-Platform Desktop Application (Tauri v2 + React/TypeScript + SQLite)  
> **Linear SemVer Roadmap**: `v0.1.0` (Core Daily Habit) → `v0.2.0` (Analytics & Local AI) → `v0.3.0` (Connected Dev & Demand Hub) → `v1.0.0` (Official Signed Release)

## Vision

A lightweight, local-first desktop companion that lives in the System Tray and an unobtrusive floating mini-widget. It orchestrates a healthy, calendar-aware workday by combining:

1. **Pomodoro & Physiological Wellness Engine**: Focus cycles paired with scheduled breaks for water, lunch, coffee, snacks, and stand-up/stretch reminders.
2. **Multi-Platform Calendar Aggregation**: Read-only sync across heterogeneous accounts (multiple Google Calendar and Outlook/Microsoft 365 accounts) to auto-fit focus and wellness blocks into real free time.
3. **FIFO Demand-Queue & Dev Task Hub (`v0.3.0`)**: Captures incoming requests from Slack (FIFO queue with Human-in-the-Loop AI reply options) and syncs assigned tasks/PRs/MRs from **GitLab**, **GitHub**, and **ClickUp** (with CI pipeline health & ClickUp auto-mapping) so you can link Pomodoro blocks directly to real deliverables.
4. **Embedded Local AI Decision Engine**: Connects to local machine AI runtimes (e.g., Ollama, LM Studio, or local OpenAI-compatible endpoints) for privacy-preserving decisions — such as rescheduling displaced breaks, summarizing/scoring queued demands, and suggesting realistic daily plans — with deterministic heuristic fallbacks when AI is offline.

## Pack Contents

| File | Purpose |
|---|---|
| `01-PRD.md` | Product Requirements Document: problem, hypothesis, linear SemVer milestones (`v0.1.0` → `v0.2.0` → `v0.3.0` → `v1.0.0`), user stories, metrics, and non-goals. |
| `02-ARCHITECTURE.md` | Lightweight Tauri v2 architecture, SQLite local-first storage, clean provider adapters (Calendars, Messaging, Local AI), and security/OAuth strategy. |
| `03-SCHEDULER-AND-AI-RULES.md` | Core domain schema, deterministic timeline auto-scheduler rules, FIFO queue mechanics, and Local AI JSON decision contracts. |
| `04-AGENT-HANDOFF-PROMPT.md` | Copy-ready Master Prompt and Multi-Agent Wave Plan to bootstrap and build the repository from scratch. |
| `05-DESIGN-AND-UX.md` | Product Design & UX blueprint: dynamic tray icons, loading/onboarding, 3-surface layout (Tray, Mini-Widget, Dashboard), 3-tier notifications, and shortcuts. |
| `06-RELEASE-AND-VERSIONING.md` | Git workflow, Conventional Commits, SemVer 2.0.0 compatibility rules, `alpha`/`beta`/`rc`/`official` channels, and tag-triggered 3-OS installer pipeline. |
| `prototype.html` | Interactive zero-dependency HTML prototype (Dashboard, Floating Mini-Widget, System Tray, Auto-DND, AI Rebalance, and Notification Toasts with simulated data). |

## How to Use This Pack

1. Create your new project repository (e.g., `cadence`).
2. Copy this folder into `docs/spec/` inside the new repository.
3. Use `04-AGENT-HANDOFF-PROMPT.md` as the initial prompt to scaffold the Tauri v2 + React + SQLite app and execute Wave 1 (`v0.1.0-alpha.1`).
