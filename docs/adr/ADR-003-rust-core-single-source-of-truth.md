# ADR-003: Rust Core as Single Source of Truth and `cadence://*` Event Bus

- **Status**: Accepted
- **Date**: 2026-12-21

## Context
Cadence renders state simultaneously across three surfaces: the **System Tray**, the **Floating Mini-Widget** window, and the **Main Dashboard** window. Duplicate JavaScript timers in separate webviews cause drift, sleep/wake discrepancies, and inconsistent break/DND states.

## Decision
The Rust core owns the authoritative monotonic timer (`ClockPort` combining monotonic seconds and UTC wall clock), Sleep/Wake gap detection (`> 10 min`), Timecard math, Deterministic Auto-Scheduler, and Auto-DND policy. It emits typed events over Tauri's event bus:
- `cadence://timer-tick`
- `cadence://schedule-updated`
- `cadence://timecard-updated`
- `cadence://sync-status`
- `cadence://sleep-gap-detected`

The React frontend interacts solely through the typed seam `src/api/cadenceClient.ts` and uses TanStack Query invalidated/updated by these events — with zero duplicate JS `setInterval` timer loops.

## Consequences
- **Positive**: Guaranteed consistency across Tray, Mini-Widget, and Dashboard; deterministic testing via fake `ClockPort`; clean multi-window isolation.
- **Negative**: Every UI surface must route mutations through typed IPC commands and handle asynchronous state snapshots gracefully.
