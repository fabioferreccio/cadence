-- Cadence Migration 002: UI & Window Preferences
-- Stores onboarding completion, manual DND override, and per-monitor mini-widget coordinates

CREATE TABLE ui_preferences (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
