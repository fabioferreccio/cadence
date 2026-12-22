# ADR-004: Local Wall-Clock Authority (`ClockPort::local_wall_now`)

- **Status:** Accepted
- **Date:** 2026-12-22

## Context
Cadence models daily workday schedules (`08:00–17:24`), timecard punches, Auto-DND windows, and monthly workday maps in the user's local wall-clock time. Previously, `ClockPort::now_utc()` was used for `today_date()` and `punch_timecard()`, causing a +3h expected-exit offset (`21:11` instead of `18:11` in `UTC-3`) and premature date rollovers at `21:00` local time.

## Decision
Separate true UTC (`ClockPort::now_utc()` — used for OAuth tokens, external HTTP APIs, and monotonic sleep-gap deltas) from local wall-clock time (`ClockPort::local_wall_now()` — projected onto `Utc` naive datetime via `chrono::Local::now().naive_local().and_utc()` in `SystemClock`, and configurable via `FakeClock::with_local_offset_min` in tests).

## Consequences
- **Positive:** `today_date()`, timecard punches, expected exit, live worked minutes, Auto-DND, and `WorkdayMap` always match the user's local clock across all timezones while keeping 100% deterministic unit tests.
- **Trade-off:** Developers must never call `Utc::now()` directly in workday domain/application flows; always inject `ClockPort`.
