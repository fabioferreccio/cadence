-- Cadence Migration 003: Local AI Runtime Settings (v0.2.0)
-- Loopback-only local LLM runtime configuration (no API keys stored here)

CREATE TABLE local_ai_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  enabled INTEGER NOT NULL DEFAULT 0 CHECK (enabled IN (0, 1)),
  provider TEXT NOT NULL DEFAULT 'ollama' CHECK (provider IN ('ollama', 'openai_compatible')),
  base_url TEXT NOT NULL DEFAULT 'http://localhost:11434',
  model TEXT NOT NULL DEFAULT 'llama3.2:3b',
  updated_at TEXT NOT NULL
);

INSERT OR IGNORE INTO local_ai_settings (id, enabled, provider, base_url, model, updated_at)
VALUES (1, 0, 'ollama', 'http://localhost:11434', 'llama3.2:3b', '2026-01-01T00:00:00Z');
