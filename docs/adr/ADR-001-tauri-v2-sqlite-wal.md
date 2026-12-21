# ADR-001: Tauri v2 + SQLite WAL for Local-First Desktop Core

- **Status**: Accepted
- **Date**: 2026-12-21

## Context
Cadence is a personal always-on desktop companion living in the System Tray and an unobtrusive floating mini-widget. It must start quickly (`< 300ms`), consume minimal idle RAM (`< 100MB`, target `< 70MB`), work fully offline, and store sensitive workday/calendar history privately on the user's machine.

## Decision
Use **Tauri v2 (Rust)** as the desktop shell paired with embedded **SQLite** configured on every connection with:
- `PRAGMA foreign_keys = ON;`
- `PRAGMA journal_mode = WAL;`
- `PRAGMA synchronous = NORMAL;`
- `PRAGMA busy_timeout = 5000;`

No Electron runtime, cloud backend, NestJS server, Redis, or BullMQ queue is used.

## Consequences
- **Positive**: Tiny installers, low idle memory (`~40–70MB` vs. Electron's `250MB+`), instant cold start, ACID local persistence, and zero cloud hosting cost or data egress.
- **Negative**: Requires native WebView2 (Windows), WebKitGTK (Linux), and platform C/C++ build toolchains for packaging; schema evolution requires ordered SQL migrations with pre-migration `.bak.<version>` backups.
