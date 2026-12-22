# ADR-005: Bounded-Context Modularization (Expand–Contract)

- **Status:** Accepted
- **Date:** 2026-12-22

## Context
Rapid milestone delivery (`v0.1.0`–`v0.5.0`) concentrated logic into 6 large files (`useI18n.ts`, `services.rs`, `cadenceClient.ts`, `repositories.rs`, `SettingsModal.tsx`, `IntegrationsModal.tsx`), increasing merge friction and cognitive load.

## Decision
Decompose legacy monoliths incrementally by bounded context using **Expand–Contract** (re-exporting public symbols from the original entrypoint during migration so zero consumers break):
- `src-tauri/src/application/services/` → `timecard`, `schedule`, `integrations`, `reports`, `ai`
- `src-tauri/src/infrastructure/db/repos/` → 1 file per aggregate
- `src/i18n/` → `locales/{en,pt-BR,es,it}.ts` + `formatters.ts`
- `src/api/` → `types.ts`, `tauriClient.ts`, `inMemoryClient.ts` re-exported via `cadenceClient.ts`

## Consequences
- **Positive:** Smaller, conflict-free PRs (`< 500` lines per new module) and faster parallel agent execution.
- **Trade-off:** Minor module boilerplate during the transition window, offset by strict `verify-architecture.mjs` CI checks.
