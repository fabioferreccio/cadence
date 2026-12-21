-- Cadence Migration 004: Opt-In External Calendar Write Scope (v0.3.0)
-- External calendar writes remain disabled (0) by default until explicit user opt-in.

ALTER TABLE accounts
  ADD COLUMN write_enabled INTEGER NOT NULL DEFAULT 0 CHECK (write_enabled IN (0, 1));
