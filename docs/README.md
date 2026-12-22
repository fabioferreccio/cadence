# Cadence Documentation

Every fact in Cadence has **one canonical home** organized into four quadrants:

1. **[Quick Start](quick-start.md)** — From zero to a running desktop app in under 5 minutes.
2. **Learn** *(Acyclic Learning Graph)*:
   - [01 · Architecture Overview](learn/01-architecture.md)
   - [02 · Workday Engine (Timecard, Pomodoro & Map)](learn/02-workday-engine.md)
   - [03 · Local AI Safety & Deterministic Fallback](learn/03-local-ai-safety.md)
3. **Guides** *(Task-Oriented Recipes)*:
   - [Integrations Setup (Calendars, Slack & Dev)](guides/integrations-setup.md)
   - [Local AI with Ollama / LM Studio](guides/local-ai-ollama.md)
   - [Release & Versioning Process](guides/release-process.md)
4. **Reference** *(Exhaustive Lookup)*:
   - [IPC Commands Reference (57 Commands)](reference/ipc-commands.md)
   - [Settings, Schema & Keychain Reference](reference/settings-schema.md)

## Architecture Decisions & Releases
- [ADRs](adr/ADR-001-tauri-v2-sqlite-wal.md) (`ADR-001` through `ADR-005`)
- [Release Notes](releases/v0.5.0.md) (`v0.1.0` through `v0.5.0`)
- Legacy milestone specs are archived in `docs/spec/` for historical traceability.
