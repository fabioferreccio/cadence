# Integrations Setup (Calendars, Slack & Dev)

All OAuth refresh tokens and Personal Access Tokens (PATs) are stored exclusively in your **OS Keychain** (`keyring`) and never written to SQLite or JSON backups.

## Calendars (Read-Only by Default)
1. Open **Integrations -> Calendars**.
2. Connect an **ICS feed** (local file or URL) or **Google Calendar / Outlook (M365)** via OAuth PKCE (zero embedded `client_secret`).
3. To allow creating external events or sending RSVPs, explicitly toggle **External Writes** per account (`accounts.write_enabled`).

## Slack, GitLab, GitHub & ClickUp
1. Open **Integrations -> Dev & Messaging**.
2. Select provider (`Slack`, `GitLab`, `GitHub`, or `ClickUp`), enter an optional self-hosted/Enterprise `base_url`, and paste your PAT.
3. Use the **Demand Hub** to triage Slack messages in strict FIFO order and correlate/bind Dev tasks to Pomodoro blocks.
