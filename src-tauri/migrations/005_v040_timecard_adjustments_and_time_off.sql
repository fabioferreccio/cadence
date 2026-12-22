-- Cadence v0.4.0: Manual/Retroactive Timecard Adjustments & Vacation/Day-Off Entries

ALTER TABLE workday_sessions
ADD COLUMN adjustment_reason TEXT;

CREATE TABLE IF NOT EXISTS time_off_entries (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('vacation', 'day_off')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK (end_date >= start_date)
);

CREATE INDEX IF NOT EXISTS idx_time_off_dates ON time_off_entries(start_date, end_date);
