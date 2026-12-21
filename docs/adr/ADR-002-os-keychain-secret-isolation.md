# ADR-002: OS Keychain Secret Isolation and Sanitized JSON Backups

- **Status**: Accepted
- **Date**: 2026-12-21

## Context
Cadence connects to personal and work external accounts (Google Calendar, Outlook/Microsoft 365, and in future milestones Slack, GitLab, GitHub, ClickUp) via OAuth 2.0 PKCE or personal access tokens, while also supporting local SQLite storage and portable JSON backups (`v0.2.0+`).

## Decision
Store all OAuth refresh/access tokens and API keys exclusively in the **OS Keychain** via the Rust `keyring` crate (service `com.ferreccio.cadence`). Use OAuth 2.0 PKCE (`S256`) with an ephemeral `127.0.0.1:0` loopback callback and **zero embedded `client_secret`**. The SQLite `accounts` table holds only non-secret metadata (`id`, `provider`, `label`, `base_url`, `auth_status`, `is_enabled`, `last_synced_at`).

## Consequences
- **Positive**: Zero secrets ever enter SQLite, logs, serialized IPC error payloads, or exported JSON backups; expired tokens transition cleanly to `auth_status = 'expired'` without stopping the timer.
- **Negative**: Users must re-authenticate on a new machine after restoring a JSON backup, and desktop OAuth requires user-supplied Client IDs until official verified app branding (`v1.0.0`).
