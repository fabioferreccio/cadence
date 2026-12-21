-- Cadence Migration 001: Initial DBA-Hardened Schema
-- Matches docs/spec/03-SCHEDULER-AND-AI-RULES.md §1 (zero forward references)

-- Workday preferences, customizable wellness defaults & overtime guardrails
CREATE TABLE workday_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  start_time TEXT NOT NULL DEFAULT '09:00',
  end_time TEXT NOT NULL DEFAULT '18:00',
  workdays_csv TEXT NOT NULL DEFAULT '1,2,3,4,5',
  max_overtime_min INTEGER NOT NULL DEFAULT 120 CHECK (max_overtime_min >= 0),
  country_code TEXT NOT NULL DEFAULT 'BR',
  pomodoro_min INTEGER NOT NULL DEFAULT 25 CHECK (pomodoro_min > 0),
  short_break_min INTEGER NOT NULL DEFAULT 5 CHECK (short_break_min > 0),
  long_break_min INTEGER NOT NULL DEFAULT 15 CHECK (long_break_min > 0),
  cycles_before_long INTEGER NOT NULL DEFAULT 4 CHECK (cycles_before_long > 0),
  water_goal_cups INTEGER NOT NULL DEFAULT 8 CHECK (water_goal_cups > 0),
  water_cup_ml INTEGER NOT NULL DEFAULT 250 CHECK (water_cup_ml > 0),
  stretch_goal_count INTEGER NOT NULL DEFAULT 4 CHECK (stretch_goal_count >= 0),
  stretch_interval_min INTEGER NOT NULL DEFAULT 90 CHECK (stretch_interval_min > 0),
  bundle_micro_breaks INTEGER NOT NULL DEFAULT 1 CHECK (bundle_micro_breaks IN (0, 1)),
  coffee_time TEXT NOT NULL DEFAULT '10:15',
  coffee_enabled INTEGER NOT NULL DEFAULT 1 CHECK (coffee_enabled IN (0, 1)),
  lunch_time TEXT NOT NULL DEFAULT '12:00',
  lunch_duration_min INTEGER NOT NULL DEFAULT 60 CHECK (lunch_duration_min >= 0),
  lunch_tolerance_min INTEGER NOT NULL DEFAULT 45 CHECK (lunch_tolerance_min >= 0),
  snack_time TEXT NOT NULL DEFAULT '16:00',
  snack_enabled INTEGER NOT NULL DEFAULT 1 CHECK (snack_enabled IN (0, 1)),
  auto_dnd_meetings INTEGER NOT NULL DEFAULT 1 CHECK (auto_dnd_meetings IN (0, 1)),
  tier3_break_overlay INTEGER NOT NULL DEFAULT 1 CHECK (tier3_break_overlay IN (0, 1)),
  widget_fade_idle INTEGER NOT NULL DEFAULT 1 CHECK (widget_fade_idle IN (0, 1)),
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'dark', 'light')),
  locale TEXT NOT NULL DEFAULT 'pt-BR' CHECK (locale IN ('pt-BR', 'en', 'es', 'it'))
);

INSERT OR IGNORE INTO workday_settings (id) VALUES (1);

-- Cached public & custom holidays (synced yearly via BrasilAPI / Nager.Date in v0.2.0+)
CREATE TABLE holidays (
  date TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'BR',
  scope TEXT NOT NULL DEFAULT 'national' CHECK (scope IN ('national', 'state', 'municipal', 'custom')),
  name TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'brasilapi' CHECK (source IN ('brasilapi', 'nager_date', 'manual')),
  PRIMARY KEY (date, country_code, scope)
);

-- Daily timecard & hour balance (explicit punches + lunch delta + sleep gap)
CREATE TABLE workday_sessions (
  workday_date TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'working', 'lunch', 'ended')),
  clock_in_at TEXT,
  lunch_out_at TEXT,
  lunch_in_at TEXT,
  clock_out_at TEXT,
  target_work_min INTEGER NOT NULL CHECK (target_work_min >= 0),
  actual_work_min INTEGER NOT NULL DEFAULT 0 CHECK (actual_work_min >= 0),
  lunch_delta_min INTEGER NOT NULL DEFAULT 0,
  sleep_gap_min INTEGER NOT NULL DEFAULT 0 CHECK (sleep_gap_min >= 0),
  balance_min INTEGER NOT NULL DEFAULT 0
);

-- Daily wellness & Pomodoro summary logs
CREATE TABLE wellness_daily_logs (
  workday_date TEXT PRIMARY KEY REFERENCES workday_sessions(workday_date) ON DELETE CASCADE,
  water_cups INTEGER NOT NULL DEFAULT 0 CHECK (water_cups >= 0),
  water_goal INTEGER NOT NULL DEFAULT 8 CHECK (water_goal > 0),
  stretch_count INTEGER NOT NULL DEFAULT 0 CHECK (stretch_count >= 0),
  stretch_goal INTEGER NOT NULL DEFAULT 4 CHECK (stretch_goal >= 0),
  pomodoros_done INTEGER NOT NULL DEFAULT 0 CHECK (pomodoros_done >= 0)
);

-- Overtime session logs (for personal balance & burnout guardrail)
CREATE TABLE overtime_logs (
  id TEXT PRIMARY KEY,
  workday_date TEXT NOT NULL REFERENCES workday_sessions(workday_date) ON DELETE CASCADE,
  started_at TEXT NOT NULL,
  ended_at TEXT,
  minutes_logged INTEGER NOT NULL DEFAULT 0 CHECK (minutes_logged >= 0),
  reason TEXT
);

-- Specialized Local AI Agent Skills & Refinement Prompts (v0.2.0+)
CREATE TABLE ai_agent_skills (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  file_name TEXT NOT NULL UNIQUE,
  model_override TEXT,
  temperature REAL NOT NULL DEFAULT 0.2 CHECK (temperature BETWEEN 0.0 AND 1.0),
  system_prompt TEXT NOT NULL,
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  updated_at TEXT NOT NULL
);

-- Connected external accounts (tokens stored in OS Keychain ONLY, never here)
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('google_calendar', 'outlook', 'ics', 'slack', 'gitlab', 'github', 'clickup')),
  label TEXT NOT NULL,
  base_url TEXT,
  auth_status TEXT NOT NULL DEFAULT 'connected' CHECK (auth_status IN ('connected', 'expired', 'error', 'disabled')),
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  last_synced_at TEXT
);

-- Cached calendar events (unique per account+external_id for idempotent upsert)
CREATE TABLE calendar_slots (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  title TEXT NOT NULL,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'busy' CHECK (status IN ('busy', 'tentative', 'free')),
  rsvp_status TEXT NOT NULL DEFAULT 'none' CHECK (rsvp_status IN ('accepted', 'declined', 'tentative', 'none')),
  hidden_locally INTEGER NOT NULL DEFAULT 0 CHECK (hidden_locally IN (0, 1)),
  CHECK (end_at > start_at),
  UNIQUE (account_id, external_id)
);

-- Synced development & project tasks (GitLab, GitHub & ClickUp - v0.3.0)
CREATE TABLE task_items (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('gitlab', 'github', 'clickup')),
  external_id TEXT NOT NULL,
  task_type TEXT NOT NULL CHECK (task_type IN ('issue', 'merge_request', 'pull_request', 'task')),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  pipeline_status TEXT CHECK (pipeline_status IN ('passing', 'failed', 'running', 'pending') OR pipeline_status IS NULL),
  priority TEXT,
  due_at TEXT,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'done')),
  synced_at TEXT NOT NULL,
  UNIQUE (account_id, external_id)
);

-- Normalized correlation map between dev PRs/MRs and project tasks (v0.3.0)
CREATE TABLE task_correlations (
  source_task_id TEXT NOT NULL REFERENCES task_items(id) ON DELETE CASCADE,
  target_task_id TEXT NOT NULL REFERENCES task_items(id) ON DELETE CASCADE,
  correlation_source TEXT NOT NULL DEFAULT 'auto' CHECK (correlation_source IN ('auto', 'manual')),
  confidence REAL CHECK (confidence BETWEEN 0.0 AND 1.0 OR confidence IS NULL),
  created_at TEXT NOT NULL,
  PRIMARY KEY (source_task_id, target_task_id),
  CHECK (source_task_id <> target_task_id)
);

-- Generated daily timeline blocks (Pomodoro, Wellness, Triage, Local Events)
CREATE TABLE schedule_blocks (
  id TEXT PRIMARY KEY,
  workday_date TEXT NOT NULL,
  title TEXT NOT NULL,
  block_type TEXT NOT NULL CHECK (block_type IN ('pomodoro', 'short_break', 'long_break', 'water', 'lunch', 'coffee', 'snack', 'stretch', 'triage', 'meeting')),
  task_id TEXT REFERENCES task_items(id) ON DELETE SET NULL,
  calendar_slot_id TEXT REFERENCES calendar_slots(id) ON DELETE SET NULL,
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'completed', 'skipped', 'snoozed')),
  source TEXT NOT NULL DEFAULT 'deterministic' CHECK (source IN ('deterministic', 'local_ai', 'manual')),
  CHECK (end_at > start_at)
);

-- FIFO Demand Queue (Slack & future MessagingProvider - v0.3.0)
CREATE TABLE demand_items (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  channel_id TEXT,
  thread_ts TEXT,
  requester TEXT NOT NULL,
  channel_label TEXT,
  raw_preview TEXT NOT NULL,
  ai_summary TEXT,
  urgency_flag TEXT NOT NULL DEFAULT 'normal' CHECK (urgency_flag IN ('normal', 'urgent_suggested')),
  received_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'in_progress', 'done', 'deferred')),
  resolved_at TEXT,
  UNIQUE (account_id, external_id)
);

-- Performance Indexes
CREATE INDEX idx_calendar_slots_range ON calendar_slots (start_at, end_at) WHERE hidden_locally = 0;
CREATE INDEX idx_schedule_blocks_date ON schedule_blocks (workday_date, start_at);
CREATE INDEX idx_demand_items_fifo ON demand_items (status, received_at);
CREATE INDEX idx_task_items_active ON task_items (provider, status, due_at);
CREATE INDEX idx_overtime_logs_date ON overtime_logs (workday_date);
