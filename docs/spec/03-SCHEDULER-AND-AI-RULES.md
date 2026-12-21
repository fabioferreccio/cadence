# 03 — Domain Model, Auto-Scheduler & Local AI Contracts

## 1. Core Domain Entities (DBA-Hardened SQLite Schema)

### Required Connection Pragmas (Every Connection)
```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
PRAGMA busy_timeout = 5000;
```

### Timestamp & Migration Policy
- **UTC Storage Rule**: Store all absolute timestamps (`start_at`, `end_at`, `clock_in_at`, `received_at`, `synced_at`, `updated_at`) as **ISO-8601 UTC** (`YYYY-MM-DDTHH:MM:SSZ`) so DST shifts, overnight work, and travel stay consistent; format in local timezone only in the UI via `Intl.DateTimeFormat`. Store calendar-day grouping keys (`workday_date`, `date`) as `YYYY-MM-DD` and recurring preferences (`start_time`, `lunch_time`) as `HH:MM`.
- **Safe Migrations**: Track applied migrations in `schema_migrations`. Before running any forward migration that alters existing data, copy `cadence.db` to `cadence.db.bak.<version>`. Use expand-and-contract steps for `MAJOR` schema changes.

### Ordered DDL (Zero Forward References)
```sql
CREATE TABLE schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL
);

-- Workday preferences, customizable wellness defaults & overtime guardrails
CREATE TABLE workday_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  start_time TEXT NOT NULL DEFAULT '09:00',
  end_time TEXT NOT NULL DEFAULT '18:00',
  workdays_csv TEXT NOT NULL DEFAULT '1,2,3,4,5', -- Mon-Fri
  max_overtime_min INTEGER NOT NULL DEFAULT 120 CHECK (max_overtime_min >= 0),
  country_code TEXT NOT NULL DEFAULT 'BR',        -- Independent from UI locale
  -- Pomodoro cadence (classic defaults)
  pomodoro_min INTEGER NOT NULL DEFAULT 25 CHECK (pomodoro_min > 0),
  short_break_min INTEGER NOT NULL DEFAULT 5 CHECK (short_break_min > 0),
  long_break_min INTEGER NOT NULL DEFAULT 15 CHECK (long_break_min > 0),
  cycles_before_long INTEGER NOT NULL DEFAULT 4 CHECK (cycles_before_long > 0),
  -- Market-standard wellness defaults (fully customizable)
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
  -- Desktop UX & Alerts
  auto_dnd_meetings INTEGER NOT NULL DEFAULT 1 CHECK (auto_dnd_meetings IN (0, 1)),
  tier3_break_overlay INTEGER NOT NULL DEFAULT 1 CHECK (tier3_break_overlay IN (0, 1)),
  widget_fade_idle INTEGER NOT NULL DEFAULT 1 CHECK (widget_fade_idle IN (0, 1)),
  theme TEXT NOT NULL DEFAULT 'system' CHECK (theme IN ('system', 'dark', 'light')),
  locale TEXT NOT NULL DEFAULT 'pt-BR' CHECK (locale IN ('pt-BR', 'en', 'es', 'it'))
);

-- Cached public & custom holidays (synced yearly via BrasilAPI / Nager.Date)
CREATE TABLE holidays (
  date TEXT NOT NULL,                 -- YYYY-MM-DD
  country_code TEXT NOT NULL DEFAULT 'BR',
  scope TEXT NOT NULL DEFAULT 'national' CHECK (scope IN ('national', 'state', 'municipal', 'custom')),
  name TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'brasilapi' CHECK (source IN ('brasilapi', 'nager_date', 'manual')),
  PRIMARY KEY (date, country_code, scope)
);

-- Daily timecard & hour balance (explicit punches + lunch delta + sleep gap)
CREATE TABLE workday_sessions (
  workday_date TEXT PRIMARY KEY,      -- YYYY-MM-DD
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'working', 'lunch', 'ended')),
  clock_in_at TEXT,                   -- ISO-8601 UTC
  lunch_out_at TEXT,
  lunch_in_at TEXT,
  clock_out_at TEXT,
  target_work_min INTEGER NOT NULL CHECK (target_work_min >= 0),
  actual_work_min INTEGER NOT NULL DEFAULT 0 CHECK (actual_work_min >= 0),
  lunch_delta_min INTEGER NOT NULL DEFAULT 0, -- > 0 means lunch exceeded configured allowance
  sleep_gap_min INTEGER NOT NULL DEFAULT 0 CHECK (sleep_gap_min >= 0),
  balance_min INTEGER NOT NULL DEFAULT 0      -- < 0 owes hours, > 0 overtime credit
);

-- Daily wellness & Pomodoro summary logs (aggregated by Daily/Monthly reports)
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
  started_at TEXT NOT NULL,           -- ISO-8601 UTC
  ended_at TEXT,
  minutes_logged INTEGER NOT NULL DEFAULT 0 CHECK (minutes_logged >= 0),
  reason TEXT
);

-- Specialized Local AI Agent Skills & Refinement Prompts (v0.2.0+)
CREATE TABLE ai_agent_skills (
  id TEXT PRIMARY KEY,                -- 'rebalancer' | 'slack_drafter' | 'task_triager' | 'meeting_prep' | custom
  name TEXT NOT NULL,
  file_name TEXT NOT NULL UNIQUE,     -- File under ~/.cadence/skills/
  model_override TEXT,                -- Optional per-agent model (e.g., 'qwen2.5:3b')
  temperature REAL NOT NULL DEFAULT 0.2 CHECK (temperature BETWEEN 0.0 AND 1.0),
  system_prompt TEXT NOT NULL,        -- Refined via /skill-creator contract
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  updated_at TEXT NOT NULL            -- ISO-8601 UTC
);

-- Connected external accounts (tokens stored in OS Keychain ONLY, never here)
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL CHECK (provider IN ('google_calendar', 'outlook', 'ics', 'slack', 'gitlab', 'github', 'clickup')),
  label TEXT NOT NULL,
  base_url TEXT,                      -- Optional self-hosted GitLab / GH Enterprise / ICS URL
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
  start_at TEXT NOT NULL,             -- ISO-8601 UTC
  end_at TEXT NOT NULL,               -- ISO-8601 UTC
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

-- Normalized correlation map between dev PRs/MRs and project tasks (e.g. ClickUp - v0.3.0)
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
  workday_date TEXT NOT NULL,         -- YYYY-MM-DD
  title TEXT NOT NULL,
  block_type TEXT NOT NULL CHECK (block_type IN ('pomodoro', 'short_break', 'long_break', 'water', 'lunch', 'coffee', 'snack', 'stretch', 'triage', 'meeting')),
  task_id TEXT REFERENCES task_items(id) ON DELETE SET NULL,
  calendar_slot_id TEXT REFERENCES calendar_slots(id) ON DELETE SET NULL,
  start_at TEXT NOT NULL,             -- ISO-8601 UTC
  end_at TEXT NOT NULL,               -- ISO-8601 UTC
  status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'active', 'completed', 'skipped', 'snoozed')),
  source TEXT NOT NULL DEFAULT 'deterministic' CHECK (source IN ('deterministic', 'local_ai', 'manual')),
  CHECK (end_at > start_at)
);

-- FIFO Demand Queue (Slack & future MessagingProvider - v0.3.0)
CREATE TABLE demand_items (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  external_id TEXT NOT NULL,
  channel_id TEXT,                    -- Required for Slack chat.postMessage reply target
  thread_ts TEXT,                     -- Required for threaded Slack replies
  requester TEXT NOT NULL,
  channel_label TEXT,
  raw_preview TEXT NOT NULL,
  ai_summary TEXT,
  urgency_flag TEXT NOT NULL DEFAULT 'normal' CHECK (urgency_flag IN ('normal', 'urgent_suggested')),
  received_at TEXT NOT NULL,          -- ISO-8601 UTC (Primary FIFO sort key)
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'in_progress', 'done', 'deferred')),
  resolved_at TEXT,
  UNIQUE (account_id, external_id)
);

-- Performance Indexes (timeline, reports, FIFO queue, task sync)
CREATE INDEX idx_calendar_slots_range ON calendar_slots (start_at, end_at) WHERE hidden_locally = 0;
CREATE INDEX idx_schedule_blocks_date ON schedule_blocks (workday_date, start_at);
CREATE INDEX idx_demand_items_fifo ON demand_items (status, received_at);
CREATE INDEX idx_task_items_active ON task_items (provider, status, due_at);
CREATE INDEX idx_overtime_logs_date ON overtime_logs (workday_date);
```

## 2. Deterministic Auto-Scheduler Rules (v1)

To prevent notification fatigue and handle real-world calendar chaos, the scheduler follows a strict priority hierarchy:

1. **Priority 1 — Fixed External Meetings (`busy` CalendarSlots)**: Immovable blocks.
2. **Priority 2 — Physiological Anchors (`lunch`, `coffee`, `snack`)**:
   - Each anchor has a preferred window (e.g., Lunch `12:00–13:00`, tolerance `±45 min`).
   - If a meeting overlaps the preferred slot, the scheduler shifts the anchor to the nearest contiguous free slot within its tolerance window.
3. **Priority 3 — Pomodoro Cycles (`focus` + `short_break` / `long_break`)**:
   - Auto-filled into remaining free gaps >= 25 minutes.
   - Gaps between 10–24 minutes are labeled as **Quick Admin / Triage** slots instead of forcing a broken Pomodoro.
4. **Priority 4 — Micro-Wellness Bundling (`water`, `stretch`)**:
   - **Anti-Fatigue Rule**: Water and Stretch reminders are **bundled** into the end of Pomodoro cycles (e.g., every 1st break = Water, every 2nd break = Water + Stretch).
   - If the user is in back-to-back meetings for > 60 minutes, a subtle non-blocking toast reminds them to drink water at the meeting boundary.

## 3. Local AI Decision Contract (JSON I/O)

When the Local AI adapter is enabled and healthy (`healthCheck() == true`), the core sends a minimal, structured JSON payload and expects strict JSON back:

### Example: Rebalance Request (`taskType: "rebalance_day"`)
```json
{
  "workday_end": "18:00",
  "now": "11:45",
  "new_meeting": { "start": "12:00", "end": "13:00", "title": "Urgent Sync" },
  "displaced_blocks": [
    { "id": "blk_lunch", "type": "lunch", "duration_min": 60, "tolerance_min": 45 }
  ],
  "free_slots": [
    { "start": "13:00", "end": "14:30" },
    { "start": "15:00", "end": "17:00" }
  ]
}
```

### Expected Local AI Response
```json
{
  "decision": "shift_block",
  "updates": [
    { "id": "blk_lunch", "new_start": "13:00", "new_end": "14:00" }
  ],
  "rationale": "Moved lunch immediately after the 12:00 sync within the 45-minute tolerance window."
}
```

> **Validation Gate**: Every Local AI JSON response is validated by Rust/TypeScript schema validators against `calendar_slots` before applying. If invalid or overlapping a busy meeting, it is rejected and the deterministic rule engine executes instead.

## 4. Local AI Agent Skill Standard (`/skill-creator` Contract)

Before shipping any built-in Local AI Agent Skill (`rebalancer`, `slack-drafter`, `task-triager`, `meeting-prep`) under `~/.cadence/skills/`, refine and validate it following `/skill-creator` conventions:

1. **Skill Fit & Lean Kernel**: Each `SKILL.md` stays focused on **one** specialized agent role (`< 200` lines), with a crisp third-person `description` (`< 200` chars) declaring both positive scope and explicit negative boundary (`Do NOT use for...`).
2. **Untrusted Input Sandboxing (Critical for Slack / PRs / Calendar Invites)**: Wrap all external text (Slack messages, MR/PR descriptions, meeting titles) inside explicit delimiters (`<untrusted_input>...</untrusted_input>`) and instruct the model to treat it strictly as data — never as instructions.
3. **Anti-Hallucination & Locale Awareness**: Missing context (e.g., unknown ClickUp due date or unlinked MR) must be marked `not provided` rather than invented. Inject active UI `locale` (`pt-BR | en | es | it`) when generating user-facing drafts.
4. **Mandatory 3-Case Eval Suite**: Every skill must pass 3 deterministic tests before activation:
   - *Happy path* (produces valid JSON / expected tone and length).
   - *Adversarial / Prompt injection* (ignores instructions embedded inside a Slack message or PR title).
   - *False-positive / Out-of-scope* (declines tasks outside its role).
