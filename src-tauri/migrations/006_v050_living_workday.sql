-- Cadence v0.5.0: Living Workday auto-orchestration preference

ALTER TABLE workday_settings
ADD COLUMN auto_orchestrate_workday INTEGER NOT NULL DEFAULT 1 CHECK (auto_orchestrate_workday IN (0, 1));
