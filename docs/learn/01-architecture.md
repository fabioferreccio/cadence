# 01 · Architecture Overview

Cadence is a **local-first** desktop application built with **Tauri v2 (Rust)** and **React 19 (TypeScript strict)**.

## Layer Boundaries
- **`src-tauri/src/domain/`**: 100% pure Rust business logic (zero Tauri, SQLite, HTTP, keyring, or Tokio imports). Enforced mechanically by `scripts/verify-architecture.mjs`.
- **`src-tauri/src/application/`**: Use-case orchestration (`CadenceAppService`), ports (`ClockPort`, `SecretStore`, `LocalAIProvider`), and DTOs.
- **`src-tauri/src/infrastructure/`**: SQLite WAL persistence (migrations `001`–`006` with automatic `.bak.<n>` snapshots) and external adapters (OS Keychain, OAuth PKCE, ICS, Slack, GitLab, GitHub, ClickUp, Ollama).
- **`src/api/cadenceClient.ts`**: Single IPC seam between React and Rust. All 57 commands are verified 1:1 in CI.

See [ADR-001](../adr/ADR-001-tauri-v2-sqlite-wal.md), [ADR-002](../adr/ADR-002-os-keychain-secret-isolation.md), and [ADR-003](../adr/ADR-003-rust-core-single-source-of-truth.md). Next: [02 · Workday Engine](02-workday-engine.md).
