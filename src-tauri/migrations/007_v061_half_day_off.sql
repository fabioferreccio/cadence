-- Cadence v0.6.1: Support half_day_off (50% daily target) in time_off_entries

CREATE TABLE time_off_entries_new (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('vacation', 'day_off', 'half_day_off')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  label TEXT NOT NULL,
  created_at TEXT NOT NULL,
  CHECK (end_date >= start_date)
);

INSERT INTO time_off_entries_new (id, kind, start_date, end_date, label, created_at)
SELECT id, kind, start_date, end_date, label, created_at FROM time_off_entries;

DROP TABLE time_off_entries;
ALTER TABLE time_off_entries_new RENAME TO time_off_entries;

CREATE INDEX IF NOT EXISTS idx_time_off_dates ON time_off_entries(start_date, end_date);
