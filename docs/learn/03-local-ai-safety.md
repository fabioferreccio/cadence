# 03 · Local AI Safety & Deterministic Fallback

Cadence supports optional on-device AI (Ollama or LM Studio) while guaranteeing full functionality offline.

## Safety Invariants
1. **Loopback Only**: `validate_loopback_url` rejects any non-loopback host (`localhost` / `127.0.0.1` / `::1` only).
2. **3-Second Timeout & Silent Fallback**: If Local AI is disabled, offline, or exceeds `3s`, Cadence falls back silently to deterministic algorithms (`rebalance_day`, `draft_demand_replies`, `triage_tasks_ai`).
3. **Untrusted Input Sandboxing**: External calendar titles, Slack messages, and PR/MR/ClickUp content are wrapped in `<untrusted_input>...</untrusted_input>` and treated strictly as data.
4. **Human-in-the-Loop**: AI reply drafts never post to Slack automatically; users must explicitly edit and click `Send to Slack`.

See [Local AI with Ollama / LM Studio](../guides/local-ai-ollama.md).
