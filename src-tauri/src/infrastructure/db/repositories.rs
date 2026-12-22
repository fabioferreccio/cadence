use chrono::Utc;
use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::infrastructure::db::connection::{Database, DbError};

fn now_utc_iso() -> String {
    Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SettingsRecord {
    pub start_time: String,
    pub end_time: String,
    pub workdays_csv: String,
    pub max_overtime_min: i64,
    pub country_code: String,
    pub pomodoro_min: i64,
    pub short_break_min: i64,
    pub long_break_min: i64,
    pub cycles_before_long: i64,
    pub water_goal_cups: i64,
    pub water_cup_ml: i64,
    pub stretch_goal_count: i64,
    pub stretch_interval_min: i64,
    pub bundle_micro_breaks: bool,
    pub coffee_time: String,
    pub coffee_enabled: bool,
    pub lunch_time: String,
    pub lunch_duration_min: i64,
    pub lunch_tolerance_min: i64,
    pub snack_time: String,
    pub snack_enabled: bool,
    pub auto_dnd_meetings: bool,
    pub tier3_break_overlay: bool,
    pub widget_fade_idle: bool,
    pub theme: String,
    pub locale: String,
    pub auto_orchestrate_workday: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WorkdaySessionRecord {
    pub workday_date: String,
    pub status: String,
    pub clock_in_at: Option<String>,
    pub lunch_out_at: Option<String>,
    pub lunch_in_at: Option<String>,
    pub clock_out_at: Option<String>,
    pub target_work_min: i64,
    pub actual_work_min: i64,
    pub lunch_delta_min: i64,
    pub sleep_gap_min: i64,
    pub balance_min: i64,
    #[serde(default)]
    pub adjustment_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WellnessDailyLogRecord {
    pub workday_date: String,
    pub water_cups: i64,
    pub water_goal: i64,
    pub stretch_count: i64,
    pub stretch_goal: i64,
    pub pomodoros_done: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct OvertimeLogRecord {
    pub id: String,
    pub workday_date: String,
    pub started_at: String,
    pub ended_at: Option<String>,
    pub minutes_logged: i64,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AccountRecord {
    pub id: String,
    pub provider: String,
    pub label: String,
    pub base_url: Option<String>,
    pub auth_status: String,
    pub is_enabled: bool,
    pub last_synced_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct CalendarSlotRecord {
    pub id: String,
    pub account_id: String,
    pub external_id: String,
    pub title: String,
    pub start_at: String,
    pub end_at: String,
    pub status: String,
    pub rsvp_status: String,
    pub hidden_locally: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScheduleBlockRecord {
    pub id: String,
    pub workday_date: String,
    pub title: String,
    pub block_type: String,
    pub task_id: Option<String>,
    pub calendar_slot_id: Option<String>,
    pub start_at: String,
    pub end_at: String,
    pub status: String,
    pub source: String,
}

pub struct SettingsRepo {
    db: Database,
}

impl SettingsRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn get(&self) -> Result<SettingsRecord, DbError> {
        let conn = self.db.lock()?;
        let row = conn.query_row(
            "SELECT start_time, end_time, workdays_csv, max_overtime_min, country_code,
                    pomodoro_min, short_break_min, long_break_min, cycles_before_long,
                    water_goal_cups, water_cup_ml, stretch_goal_count, stretch_interval_min,
                    bundle_micro_breaks, coffee_time, coffee_enabled, lunch_time,
                    lunch_duration_min, lunch_tolerance_min, snack_time, snack_enabled,
                    auto_dnd_meetings, tier3_break_overlay, widget_fade_idle, theme, locale,
                    auto_orchestrate_workday
             FROM workday_settings
             WHERE id = 1",
            [],
            |r| {
                Ok(SettingsRecord {
                    start_time: r.get(0)?,
                    end_time: r.get(1)?,
                    workdays_csv: r.get(2)?,
                    max_overtime_min: r.get(3)?,
                    country_code: r.get(4)?,
                    pomodoro_min: r.get(5)?,
                    short_break_min: r.get(6)?,
                    long_break_min: r.get(7)?,
                    cycles_before_long: r.get(8)?,
                    water_goal_cups: r.get(9)?,
                    water_cup_ml: r.get(10)?,
                    stretch_goal_count: r.get(11)?,
                    stretch_interval_min: r.get(12)?,
                    bundle_micro_breaks: r.get::<_, i64>(13)? != 0,
                    coffee_time: r.get(14)?,
                    coffee_enabled: r.get::<_, i64>(15)? != 0,
                    lunch_time: r.get(16)?,
                    lunch_duration_min: r.get(17)?,
                    lunch_tolerance_min: r.get(18)?,
                    snack_time: r.get(19)?,
                    snack_enabled: r.get::<_, i64>(20)? != 0,
                    auto_dnd_meetings: r.get::<_, i64>(21)? != 0,
                    tier3_break_overlay: r.get::<_, i64>(22)? != 0,
                    widget_fade_idle: r.get::<_, i64>(23)? != 0,
                    theme: r.get(24)?,
                    locale: r.get(25)?,
                    auto_orchestrate_workday: r.get::<_, i64>(26)? != 0,
                })
            },
        )?;
        Ok(row)
    }

    pub fn save(&self, s: &SettingsRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "UPDATE workday_settings SET
               start_time = ?1,
               end_time = ?2,
               workdays_csv = ?3,
               max_overtime_min = ?4,
               country_code = ?5,
               pomodoro_min = ?6,
               short_break_min = ?7,
               long_break_min = ?8,
               cycles_before_long = ?9,
               water_goal_cups = ?10,
               water_cup_ml = ?11,
               stretch_goal_count = ?12,
               stretch_interval_min = ?13,
               bundle_micro_breaks = ?14,
               coffee_time = ?15,
               coffee_enabled = ?16,
               lunch_time = ?17,
               lunch_duration_min = ?18,
               lunch_tolerance_min = ?19,
               snack_time = ?20,
               snack_enabled = ?21,
               auto_dnd_meetings = ?22,
               tier3_break_overlay = ?23,
               widget_fade_idle = ?24,
               theme = ?25,
               locale = ?26,
               auto_orchestrate_workday = ?27
             WHERE id = 1",
            params![
                s.start_time,
                s.end_time,
                s.workdays_csv,
                s.max_overtime_min,
                s.country_code,
                s.pomodoro_min,
                s.short_break_min,
                s.long_break_min,
                s.cycles_before_long,
                s.water_goal_cups,
                s.water_cup_ml,
                s.stretch_goal_count,
                s.stretch_interval_min,
                i64::from(s.bundle_micro_breaks),
                s.coffee_time,
                i64::from(s.coffee_enabled),
                s.lunch_time,
                s.lunch_duration_min,
                s.lunch_tolerance_min,
                s.snack_time,
                i64::from(s.snack_enabled),
                i64::from(s.auto_dnd_meetings),
                i64::from(s.tier3_break_overlay),
                i64::from(s.widget_fade_idle),
                s.theme,
                s.locale,
                i64::from(s.auto_orchestrate_workday),
            ],
        )?;
        Ok(())
    }
}

pub struct TimecardRepo {
    db: Database,
}

impl TimecardRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn get_session(&self, workday_date: &str) -> Result<Option<WorkdaySessionRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT workday_date, status, clock_in_at, lunch_out_at, lunch_in_at, clock_out_at,
                        target_work_min, actual_work_min, lunch_delta_min, sleep_gap_min, balance_min,
                        adjustment_reason
                 FROM workday_sessions
                 WHERE workday_date = ?1",
                params![workday_date],
                |r| {
                    Ok(WorkdaySessionRecord {
                        workday_date: r.get(0)?,
                        status: r.get(1)?,
                        clock_in_at: r.get(2)?,
                        lunch_out_at: r.get(3)?,
                        lunch_in_at: r.get(4)?,
                        clock_out_at: r.get(5)?,
                        target_work_min: r.get(6)?,
                        actual_work_min: r.get(7)?,
                        lunch_delta_min: r.get(8)?,
                        sleep_gap_min: r.get(9)?,
                        balance_min: r.get(10)?,
                        adjustment_reason: r.get(11)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    }

    pub fn first_recorded_session_date(&self) -> Result<Option<String>, DbError> {
        let conn = self.db.lock()?;
        let date: Option<String> = conn.query_row(
            "SELECT MIN(workday_date)
             FROM workday_sessions
             WHERE clock_in_at IS NOT NULL
                OR actual_work_min > 0
                OR adjustment_reason IS NOT NULL",
            [],
            |r| r.get(0),
        )?;
        Ok(date)
    }

    pub fn upsert_session(&self, session: &WorkdaySessionRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO workday_sessions (
               workday_date, status, clock_in_at, lunch_out_at, lunch_in_at, clock_out_at,
               target_work_min, actual_work_min, lunch_delta_min, sleep_gap_min, balance_min,
               adjustment_reason
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
             ON CONFLICT(workday_date) DO UPDATE SET
               status = excluded.status,
               clock_in_at = excluded.clock_in_at,
               lunch_out_at = excluded.lunch_out_at,
               lunch_in_at = excluded.lunch_in_at,
               clock_out_at = excluded.clock_out_at,
               target_work_min = excluded.target_work_min,
               actual_work_min = excluded.actual_work_min,
               lunch_delta_min = excluded.lunch_delta_min,
               sleep_gap_min = excluded.sleep_gap_min,
               balance_min = excluded.balance_min,
               adjustment_reason = excluded.adjustment_reason",
            params![
                session.workday_date,
                session.status,
                session.clock_in_at,
                session.lunch_out_at,
                session.lunch_in_at,
                session.clock_out_at,
                session.target_work_min,
                session.actual_work_min,
                session.lunch_delta_min,
                session.sleep_gap_min,
                session.balance_min,
                session.adjustment_reason,
            ],
        )?;
        Ok(())
    }

    pub fn get_wellness(
        &self,
        workday_date: &str,
    ) -> Result<Option<WellnessDailyLogRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT workday_date, water_cups, water_goal, stretch_count, stretch_goal, pomodoros_done
                 FROM wellness_daily_logs
                 WHERE workday_date = ?1",
                params![workday_date],
                |r| {
                    Ok(WellnessDailyLogRecord {
                        workday_date: r.get(0)?,
                        water_cups: r.get(1)?,
                        water_goal: r.get(2)?,
                        stretch_count: r.get(3)?,
                        stretch_goal: r.get(4)?,
                        pomodoros_done: r.get(5)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    }

    pub fn upsert_wellness(&self, log: &WellnessDailyLogRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO wellness_daily_logs (
               workday_date, water_cups, water_goal, stretch_count, stretch_goal, pomodoros_done
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(workday_date) DO UPDATE SET
               water_cups = excluded.water_cups,
               water_goal = excluded.water_goal,
               stretch_count = excluded.stretch_count,
               stretch_goal = excluded.stretch_goal,
               pomodoros_done = excluded.pomodoros_done",
            params![
                log.workday_date,
                log.water_cups,
                log.water_goal,
                log.stretch_count,
                log.stretch_goal,
                log.pomodoros_done,
            ],
        )?;
        Ok(())
    }

    pub fn insert_overtime_log(&self, log: &OvertimeLogRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO overtime_logs (id, workday_date, started_at, ended_at, minutes_logged, reason)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            params![
                log.id,
                log.workday_date,
                log.started_at,
                log.ended_at,
                log.minutes_logged,
                log.reason,
            ],
        )?;
        Ok(())
    }

    pub fn list_overtime_logs(
        &self,
        workday_date: &str,
    ) -> Result<Vec<OvertimeLogRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, workday_date, started_at, ended_at, minutes_logged, reason
             FROM overtime_logs
             WHERE workday_date = ?1
             ORDER BY started_at ASC",
        )?;
        let rows = stmt
            .query_map(params![workday_date], |r| {
                Ok(OvertimeLogRecord {
                    id: r.get(0)?,
                    workday_date: r.get(1)?,
                    started_at: r.get(2)?,
                    ended_at: r.get(3)?,
                    minutes_logged: r.get(4)?,
                    reason: r.get(5)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn list_sessions_for_month(
        &self,
        year_month: &str,
    ) -> Result<Vec<WorkdaySessionRecord>, DbError> {
        let prefix = format!("{year_month}%");
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT workday_date, status, clock_in_at, lunch_out_at, lunch_in_at, clock_out_at,
                    target_work_min, actual_work_min, lunch_delta_min, sleep_gap_min, balance_min,
                    adjustment_reason
             FROM workday_sessions
             WHERE workday_date LIKE ?1
             ORDER BY workday_date ASC",
        )?;
        let rows = stmt
            .query_map(params![prefix], |r| {
                Ok(WorkdaySessionRecord {
                    workday_date: r.get(0)?,
                    status: r.get(1)?,
                    clock_in_at: r.get(2)?,
                    lunch_out_at: r.get(3)?,
                    lunch_in_at: r.get(4)?,
                    clock_out_at: r.get(5)?,
                    target_work_min: r.get(6)?,
                    actual_work_min: r.get(7)?,
                    lunch_delta_min: r.get(8)?,
                    sleep_gap_min: r.get(9)?,
                    balance_min: r.get(10)?,
                    adjustment_reason: r.get(11)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn list_wellness_for_month(
        &self,
        year_month: &str,
    ) -> Result<Vec<WellnessDailyLogRecord>, DbError> {
        let prefix = format!("{year_month}%");
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT workday_date, water_cups, water_goal, stretch_count, stretch_goal, pomodoros_done
             FROM wellness_daily_logs
             WHERE workday_date LIKE ?1
             ORDER BY workday_date ASC",
        )?;
        let rows = stmt
            .query_map(params![prefix], |r| {
                Ok(WellnessDailyLogRecord {
                    workday_date: r.get(0)?,
                    water_cups: r.get(1)?,
                    water_goal: r.get(2)?,
                    stretch_count: r.get(3)?,
                    stretch_goal: r.get(4)?,
                    pomodoros_done: r.get(5)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn list_overtime_for_month(
        &self,
        year_month: &str,
    ) -> Result<Vec<OvertimeLogRecord>, DbError> {
        let prefix = format!("{year_month}%");
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, workday_date, started_at, ended_at, minutes_logged, reason
             FROM overtime_logs
             WHERE workday_date LIKE ?1
             ORDER BY started_at ASC",
        )?;
        let rows = stmt
            .query_map(params![prefix], |r| {
                Ok(OvertimeLogRecord {
                    id: r.get(0)?,
                    workday_date: r.get(1)?,
                    started_at: r.get(2)?,
                    ended_at: r.get(3)?,
                    minutes_logged: r.get(4)?,
                    reason: r.get(5)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn list_all_sessions(&self) -> Result<Vec<WorkdaySessionRecord>, DbError> {
        self.list_sessions_for_month("")
    }

    pub fn list_all_wellness(&self) -> Result<Vec<WellnessDailyLogRecord>, DbError> {
        self.list_wellness_for_month("")
    }

    pub fn list_all_overtime(&self) -> Result<Vec<OvertimeLogRecord>, DbError> {
        self.list_overtime_for_month("")
    }

    /// Atomically replaces timecard history inside a single SQLite transaction.
    pub fn replace_timecard_history(
        &self,
        sessions: &[WorkdaySessionRecord],
        wellness: &[WellnessDailyLogRecord],
        overtime: &[OvertimeLogRecord],
    ) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        let tx = conn.unchecked_transaction()?;
        tx.execute("DELETE FROM overtime_logs", [])?;
        tx.execute("DELETE FROM wellness_daily_logs", [])?;
        tx.execute("DELETE FROM workday_sessions", [])?;
        for s in sessions {
            tx.execute(
                "INSERT INTO workday_sessions (
                   workday_date, status, clock_in_at, lunch_out_at, lunch_in_at, clock_out_at,
                   target_work_min, actual_work_min, lunch_delta_min, sleep_gap_min, balance_min
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
                params![
                    s.workday_date,
                    s.status,
                    s.clock_in_at,
                    s.lunch_out_at,
                    s.lunch_in_at,
                    s.clock_out_at,
                    s.target_work_min,
                    s.actual_work_min,
                    s.lunch_delta_min,
                    s.sleep_gap_min,
                    s.balance_min,
                ],
            )?;
        }
        for w in wellness {
            tx.execute(
                "INSERT INTO wellness_daily_logs (
                   workday_date, water_cups, water_goal, stretch_count, stretch_goal, pomodoros_done
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    w.workday_date,
                    w.water_cups,
                    w.water_goal,
                    w.stretch_count,
                    w.stretch_goal,
                    w.pomodoros_done,
                ],
            )?;
        }
        for o in overtime {
            tx.execute(
                "INSERT INTO overtime_logs (
                   id, workday_date, started_at, ended_at, minutes_logged, reason
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![
                    o.id,
                    o.workday_date,
                    o.started_at,
                    o.ended_at,
                    o.minutes_logged,
                    o.reason,
                ],
            )?;
        }
        tx.commit()?;
        Ok(())
    }
}

pub struct AccountRepo {
    db: Database,
}

impl AccountRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn list(&self) -> Result<Vec<AccountRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, provider, label, base_url, auth_status, is_enabled, last_synced_at
             FROM accounts
             ORDER BY label ASC",
        )?;
        let rows = stmt
            .query_map([], |r| {
                Ok(AccountRecord {
                    id: r.get(0)?,
                    provider: r.get(1)?,
                    label: r.get(2)?,
                    base_url: r.get(3)?,
                    auth_status: r.get(4)?,
                    is_enabled: r.get::<_, i64>(5)? != 0,
                    last_synced_at: r.get(6)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn get(&self, id: &str) -> Result<Option<AccountRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT id, provider, label, base_url, auth_status, is_enabled, last_synced_at
                 FROM accounts WHERE id = ?1",
                params![id],
                |r| {
                    Ok(AccountRecord {
                        id: r.get(0)?,
                        provider: r.get(1)?,
                        label: r.get(2)?,
                        base_url: r.get(3)?,
                        auth_status: r.get(4)?,
                        is_enabled: r.get::<_, i64>(5)? != 0,
                        last_synced_at: r.get(6)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    }

    pub fn upsert(&self, account: &AccountRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO accounts (id, provider, label, base_url, auth_status, is_enabled, last_synced_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
             ON CONFLICT(id) DO UPDATE SET
               provider = excluded.provider,
               label = excluded.label,
               base_url = excluded.base_url,
               auth_status = excluded.auth_status,
               is_enabled = excluded.is_enabled,
               last_synced_at = excluded.last_synced_at",
            params![
                account.id,
                account.provider,
                account.label,
                account.base_url,
                account.auth_status,
                i64::from(account.is_enabled),
                account.last_synced_at,
            ],
        )?;
        Ok(())
    }

    pub fn update_sync_status(
        &self,
        id: &str,
        auth_status: &str,
        last_synced_at: Option<&str>,
    ) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "UPDATE accounts SET auth_status = ?1, last_synced_at = COALESCE(?2, last_synced_at) WHERE id = ?3",
            params![auth_status, last_synced_at, id],
        )?;
        Ok(())
    }

    pub fn delete(&self, id: &str) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute("DELETE FROM accounts WHERE id = ?1", params![id])?;
        Ok(affected)
    }

    pub fn is_write_enabled(&self, id: &str) -> Result<bool, DbError> {
        let conn = self.db.lock()?;
        let flag: Option<i64> = conn
            .query_row(
                "SELECT write_enabled FROM accounts WHERE id = ?1",
                params![id],
                |r| r.get(0),
            )
            .optional()?;
        Ok(flag.unwrap_or(0) != 0)
    }

    pub fn set_write_enabled(&self, id: &str, enabled: bool) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute(
            "UPDATE accounts SET write_enabled = ?1 WHERE id = ?2",
            params![i64::from(enabled), id],
        )?;
        Ok(affected)
    }
}

pub struct CalendarSlotRepo {
    db: Database,
}

impl CalendarSlotRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    /// Idempotent upsert keyed by UNIQUE(account_id, external_id), preserving hidden_locally.
    pub fn upsert(&self, slot: &CalendarSlotRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO calendar_slots (
               id, account_id, external_id, title, start_at, end_at, status, rsvp_status, hidden_locally
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(account_id, external_id) DO UPDATE SET
               title = excluded.title,
               start_at = excluded.start_at,
               end_at = excluded.end_at,
               status = excluded.status,
               rsvp_status = excluded.rsvp_status",
            params![
                slot.id,
                slot.account_id,
                slot.external_id,
                slot.title,
                slot.start_at,
                slot.end_at,
                slot.status,
                slot.rsvp_status,
                i64::from(slot.hidden_locally),
            ],
        )?;
        Ok(())
    }

    pub fn set_hidden_locally(&self, id: &str, hidden: bool) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute(
            "UPDATE calendar_slots SET hidden_locally = ?1 WHERE id = ?2",
            params![i64::from(hidden), id],
        )?;
        Ok(affected)
    }

    pub fn list_for_range(
        &self,
        start_utc: &str,
        end_utc: &str,
        include_hidden: bool,
    ) -> Result<Vec<CalendarSlotRecord>, DbError> {
        let conn = self.db.lock()?;
        let sql = if include_hidden {
            "SELECT id, account_id, external_id, title, start_at, end_at, status, rsvp_status, hidden_locally
             FROM calendar_slots
             WHERE end_at > ?1 AND start_at < ?2
             ORDER BY start_at ASC"
        } else {
            "SELECT id, account_id, external_id, title, start_at, end_at, status, rsvp_status, hidden_locally
             FROM calendar_slots
             WHERE hidden_locally = 0 AND end_at > ?1 AND start_at < ?2
             ORDER BY start_at ASC"
        };
        let mut stmt = conn.prepare(sql)?;
        let rows = stmt
            .query_map(params![start_utc, end_utc], |r| {
                Ok(CalendarSlotRecord {
                    id: r.get(0)?,
                    account_id: r.get(1)?,
                    external_id: r.get(2)?,
                    title: r.get(3)?,
                    start_at: r.get(4)?,
                    end_at: r.get(5)?,
                    status: r.get(6)?,
                    rsvp_status: r.get(7)?,
                    hidden_locally: r.get::<_, i64>(8)? != 0,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }
}

pub struct ScheduleBlockRepo {
    db: Database,
}

impl ScheduleBlockRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn list_for_date(&self, workday_date: &str) -> Result<Vec<ScheduleBlockRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, workday_date, title, block_type, task_id, calendar_slot_id,
                    start_at, end_at, status, source
             FROM schedule_blocks
             WHERE workday_date = ?1
             ORDER BY start_at ASC",
        )?;
        let rows = stmt
            .query_map(params![workday_date], |r| {
                Ok(ScheduleBlockRecord {
                    id: r.get(0)?,
                    workday_date: r.get(1)?,
                    title: r.get(2)?,
                    block_type: r.get(3)?,
                    task_id: r.get(4)?,
                    calendar_slot_id: r.get(5)?,
                    start_at: r.get(6)?,
                    end_at: r.get(7)?,
                    status: r.get(8)?,
                    source: r.get(9)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    /// Replaces planned deterministic/local_ai blocks while preserving manual/local events and completed/active history.
    pub fn replace_deterministic_for_date(
        &self,
        workday_date: &str,
        blocks: &[ScheduleBlockRecord],
    ) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        let tx = conn.unchecked_transaction()?;
        tx.execute(
            "DELETE FROM schedule_blocks
             WHERE workday_date = ?1
               AND source IN ('deterministic', 'local_ai')
               AND status = 'planned'",
            params![workday_date],
        )?;
        for b in blocks {
            tx.execute(
                "INSERT INTO schedule_blocks (
                   id, workday_date, title, block_type, task_id, calendar_slot_id,
                   start_at, end_at, status, source
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
                 ON CONFLICT(id) DO UPDATE SET
                   title = excluded.title,
                   start_at = excluded.start_at,
                   end_at = excluded.end_at,
                   status = excluded.status,
                   source = excluded.source",
                params![
                    b.id,
                    b.workday_date,
                    b.title,
                    b.block_type,
                    b.task_id,
                    b.calendar_slot_id,
                    b.start_at,
                    b.end_at,
                    b.status,
                    b.source,
                ],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn insert(&self, block: &ScheduleBlockRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO schedule_blocks (
               id, workday_date, title, block_type, task_id, calendar_slot_id,
               start_at, end_at, status, source
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)",
            params![
                block.id,
                block.workday_date,
                block.title,
                block.block_type,
                block.task_id,
                block.calendar_slot_id,
                block.start_at,
                block.end_at,
                block.status,
                block.source,
            ],
        )?;
        Ok(())
    }

    pub fn update_status(&self, id: &str, status: &str) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute(
            "UPDATE schedule_blocks SET status = ?1 WHERE id = ?2",
            params![status, id],
        )?;
        Ok(affected)
    }

    pub fn bind_task(
        &self,
        block_id: &str,
        task_id: Option<&str>,
        new_title: Option<&str>,
    ) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute(
            "UPDATE schedule_blocks
             SET task_id = ?1,
                 title = COALESCE(?2, title)
             WHERE id = ?3",
            params![task_id, new_title, block_id],
        )?;
        Ok(affected)
    }

    pub fn list_for_month(&self, year_month: &str) -> Result<Vec<ScheduleBlockRecord>, DbError> {
        let prefix = format!("{year_month}%");
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, workday_date, title, block_type, task_id, calendar_slot_id,
                    start_at, end_at, status, source
             FROM schedule_blocks
             WHERE workday_date LIKE ?1
             ORDER BY start_at ASC",
        )?;
        let rows = stmt
            .query_map(params![prefix], |r| {
                Ok(ScheduleBlockRecord {
                    id: r.get(0)?,
                    workday_date: r.get(1)?,
                    title: r.get(2)?,
                    block_type: r.get(3)?,
                    task_id: r.get(4)?,
                    calendar_slot_id: r.get(5)?,
                    start_at: r.get(6)?,
                    end_at: r.get(7)?,
                    status: r.get(8)?,
                    source: r.get(9)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }
}

pub struct UiPrefRepo {
    db: Database,
}

impl UiPrefRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn get(&self, key: &str) -> Result<Option<String>, DbError> {
        let conn = self.db.lock()?;
        let val = conn
            .query_row(
                "SELECT value FROM ui_preferences WHERE key = ?1",
                params![key],
                |r| r.get(0),
            )
            .optional()?;
        Ok(val)
    }

    pub fn set(&self, key: &str, value: &str) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO ui_preferences (key, value, updated_at)
             VALUES (?1, ?2, ?3)
             ON CONFLICT(key) DO UPDATE SET
               value = excluded.value,
               updated_at = excluded.updated_at",
            params![key, value, now_utc_iso()],
        )?;
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct HolidayRecord {
    pub date: String,
    pub country_code: String,
    pub scope: String,
    pub name: String,
    pub source: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct AiSkillRecord {
    pub id: String,
    pub name: String,
    pub file_name: String,
    pub model_override: Option<String>,
    pub temperature: f64,
    pub system_prompt: String,
    pub is_enabled: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LocalAiSettingsRecord {
    pub enabled: bool,
    pub provider: String,
    pub base_url: String,
    pub model: String,
    pub updated_at: String,
}

pub struct HolidayRepo {
    db: Database,
}

impl HolidayRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn list_for_year(
        &self,
        year: i32,
        country_code: &str,
    ) -> Result<Vec<HolidayRecord>, DbError> {
        let prefix = format!("{year:04}-%");
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT date, country_code, scope, name, source
             FROM holidays
             WHERE date LIKE ?1 AND country_code = ?2
             ORDER BY date ASC, scope ASC",
        )?;
        let rows = stmt
            .query_map(params![prefix, country_code], |r| {
                Ok(HolidayRecord {
                    date: r.get(0)?,
                    country_code: r.get(1)?,
                    scope: r.get(2)?,
                    name: r.get(3)?,
                    source: r.get(4)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn list_for_month(
        &self,
        year_month: &str,
        country_code: &str,
    ) -> Result<Vec<HolidayRecord>, DbError> {
        let prefix = format!("{year_month}%");
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT date, country_code, scope, name, source
             FROM holidays
             WHERE date LIKE ?1 AND country_code = ?2
             ORDER BY date ASC, scope ASC",
        )?;
        let rows = stmt
            .query_map(params![prefix, country_code], |r| {
                Ok(HolidayRecord {
                    date: r.get(0)?,
                    country_code: r.get(1)?,
                    scope: r.get(2)?,
                    name: r.get(3)?,
                    source: r.get(4)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn find_for_date(
        &self,
        date: &str,
        country_code: &str,
    ) -> Result<Option<HolidayRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT date, country_code, scope, name, source
                 FROM holidays
                 WHERE date = ?1 AND country_code = ?2
                 ORDER BY CASE scope
                   WHEN 'custom' THEN 1
                   WHEN 'municipal' THEN 2
                   WHEN 'state' THEN 3
                   ELSE 4
                 END
                 LIMIT 1",
                params![date, country_code],
                |r| {
                    Ok(HolidayRecord {
                        date: r.get(0)?,
                        country_code: r.get(1)?,
                        scope: r.get(2)?,
                        name: r.get(3)?,
                        source: r.get(4)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    }

    pub fn list_all(&self) -> Result<Vec<HolidayRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT date, country_code, scope, name, source
             FROM holidays
             ORDER BY date ASC, country_code ASC, scope ASC",
        )?;
        let rows = stmt
            .query_map([], |r| {
                Ok(HolidayRecord {
                    date: r.get(0)?,
                    country_code: r.get(1)?,
                    scope: r.get(2)?,
                    name: r.get(3)?,
                    source: r.get(4)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert(&self, holiday: &HolidayRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO holidays (date, country_code, scope, name, source)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(date, country_code, scope) DO UPDATE SET
               name = excluded.name,
               source = excluded.source",
            params![
                holiday.date,
                holiday.country_code,
                holiday.scope,
                holiday.name,
                holiday.source,
            ],
        )?;
        Ok(())
    }

    pub fn upsert_many(&self, holidays: &[HolidayRecord]) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        let tx = conn.unchecked_transaction()?;
        for h in holidays {
            tx.execute(
                "INSERT INTO holidays (date, country_code, scope, name, source)
                 VALUES (?1, ?2, ?3, ?4, ?5)
                 ON CONFLICT(date, country_code, scope) DO UPDATE SET
                   name = excluded.name,
                   source = excluded.source",
                params![h.date, h.country_code, h.scope, h.name, h.source],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn delete(&self, date: &str, country_code: &str, scope: &str) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute(
            "DELETE FROM holidays WHERE date = ?1 AND country_code = ?2 AND scope = ?3",
            params![date, country_code, scope],
        )?;
        Ok(affected)
    }

    pub fn replace_all(&self, holidays: &[HolidayRecord]) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        let tx = conn.unchecked_transaction()?;
        tx.execute("DELETE FROM holidays", [])?;
        for h in holidays {
            tx.execute(
                "INSERT INTO holidays (date, country_code, scope, name, source)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![h.date, h.country_code, h.scope, h.name, h.source],
            )?;
        }
        tx.commit()?;
        Ok(())
    }
}

pub struct AiSkillRepo {
    db: Database,
}

impl AiSkillRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn list(&self) -> Result<Vec<AiSkillRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, name, file_name, model_override, temperature, system_prompt, is_enabled, updated_at
             FROM ai_agent_skills
             ORDER BY name ASC",
        )?;
        let rows = stmt
            .query_map([], |r| {
                Ok(AiSkillRecord {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    file_name: r.get(2)?,
                    model_override: r.get(3)?,
                    temperature: r.get(4)?,
                    system_prompt: r.get(5)?,
                    is_enabled: r.get::<_, i64>(6)? != 0,
                    updated_at: r.get(7)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn get(&self, id: &str) -> Result<Option<AiSkillRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT id, name, file_name, model_override, temperature, system_prompt, is_enabled, updated_at
                 FROM ai_agent_skills
                 WHERE id = ?1",
                params![id],
                |r| {
                    Ok(AiSkillRecord {
                        id: r.get(0)?,
                        name: r.get(1)?,
                        file_name: r.get(2)?,
                        model_override: r.get(3)?,
                        temperature: r.get(4)?,
                        system_prompt: r.get(5)?,
                        is_enabled: r.get::<_, i64>(6)? != 0,
                        updated_at: r.get(7)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    }

    pub fn upsert(&self, skill: &AiSkillRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO ai_agent_skills (
               id, name, file_name, model_override, temperature, system_prompt, is_enabled, updated_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name,
               file_name = excluded.file_name,
               model_override = excluded.model_override,
               temperature = excluded.temperature,
               system_prompt = excluded.system_prompt,
               is_enabled = excluded.is_enabled,
               updated_at = excluded.updated_at",
            params![
                skill.id,
                skill.name,
                skill.file_name,
                skill.model_override,
                skill.temperature,
                skill.system_prompt,
                i64::from(skill.is_enabled),
                skill.updated_at,
            ],
        )?;
        Ok(())
    }

    pub fn delete(&self, id: &str) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute("DELETE FROM ai_agent_skills WHERE id = ?1", params![id])?;
        Ok(affected)
    }

    pub fn replace_all(&self, skills: &[AiSkillRecord]) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        let tx = conn.unchecked_transaction()?;
        tx.execute("DELETE FROM ai_agent_skills", [])?;
        for skill in skills {
            tx.execute(
                "INSERT INTO ai_agent_skills (
                   id, name, file_name, model_override, temperature, system_prompt, is_enabled, updated_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
                params![
                    skill.id,
                    skill.name,
                    skill.file_name,
                    skill.model_override,
                    skill.temperature,
                    skill.system_prompt,
                    i64::from(skill.is_enabled),
                    skill.updated_at,
                ],
            )?;
        }
        tx.commit()?;
        Ok(())
    }
}

pub struct LocalAiSettingsRepo {
    db: Database,
}

impl LocalAiSettingsRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn get(&self) -> Result<LocalAiSettingsRecord, DbError> {
        let conn = self.db.lock()?;
        let row = conn.query_row(
            "SELECT enabled, provider, base_url, model, updated_at
             FROM local_ai_settings
             WHERE id = 1",
            [],
            |r| {
                Ok(LocalAiSettingsRecord {
                    enabled: r.get::<_, i64>(0)? != 0,
                    provider: r.get(1)?,
                    base_url: r.get(2)?,
                    model: r.get(3)?,
                    updated_at: r.get(4)?,
                })
            },
        )?;
        Ok(row)
    }

    pub fn save(&self, cfg: &LocalAiSettingsRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "UPDATE local_ai_settings SET
               enabled = ?1,
               provider = ?2,
               base_url = ?3,
               model = ?4,
               updated_at = ?5
             WHERE id = 1",
            params![
                i64::from(cfg.enabled),
                cfg.provider,
                cfg.base_url,
                cfg.model,
                cfg.updated_at,
            ],
        )?;
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TaskItemRecord {
    pub id: String,
    pub account_id: String,
    pub provider: String,
    pub external_id: String,
    pub task_type: String,
    pub title: String,
    pub url: String,
    pub pipeline_status: Option<String>,
    pub priority: Option<String>,
    pub due_at: Option<String>,
    pub status: String,
    pub synced_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TaskCorrelationRecord {
    pub source_task_id: String,
    pub target_task_id: String,
    pub correlation_source: String,
    pub confidence: Option<f64>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DemandItemRecord {
    pub id: String,
    pub account_id: String,
    pub external_id: String,
    pub channel_id: Option<String>,
    pub thread_ts: Option<String>,
    pub requester: String,
    pub channel_label: Option<String>,
    pub raw_preview: String,
    pub ai_summary: Option<String>,
    pub urgency_flag: String,
    pub received_at: String,
    pub status: String,
    pub resolved_at: Option<String>,
}

pub struct TaskRepo {
    db: Database,
}

impl TaskRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn list(&self) -> Result<Vec<TaskItemRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, account_id, provider, external_id, task_type, title, url,
                    pipeline_status, priority, due_at, status, synced_at
             FROM task_items
             ORDER BY CASE status WHEN 'in_progress' THEN 1 WHEN 'open' THEN 2 ELSE 3 END,
                      COALESCE(due_at, '9999-12-31T23:59:59Z') ASC,
                      title ASC",
        )?;
        let rows = stmt
            .query_map([], |r| {
                Ok(TaskItemRecord {
                    id: r.get(0)?,
                    account_id: r.get(1)?,
                    provider: r.get(2)?,
                    external_id: r.get(3)?,
                    task_type: r.get(4)?,
                    title: r.get(5)?,
                    url: r.get(6)?,
                    pipeline_status: r.get(7)?,
                    priority: r.get(8)?,
                    due_at: r.get(9)?,
                    status: r.get(10)?,
                    synced_at: r.get(11)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn get(&self, id: &str) -> Result<Option<TaskItemRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT id, account_id, provider, external_id, task_type, title, url,
                        pipeline_status, priority, due_at, status, synced_at
                 FROM task_items WHERE id = ?1",
                params![id],
                |r| {
                    Ok(TaskItemRecord {
                        id: r.get(0)?,
                        account_id: r.get(1)?,
                        provider: r.get(2)?,
                        external_id: r.get(3)?,
                        task_type: r.get(4)?,
                        title: r.get(5)?,
                        url: r.get(6)?,
                        pipeline_status: r.get(7)?,
                        priority: r.get(8)?,
                        due_at: r.get(9)?,
                        status: r.get(10)?,
                        synced_at: r.get(11)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    }

    /// Idempotent upsert keyed by UNIQUE(account_id, external_id).
    pub fn upsert_many(&self, tasks: &[TaskItemRecord]) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        let tx = conn.unchecked_transaction()?;
        for t in tasks {
            tx.execute(
                "INSERT INTO task_items (
                   id, account_id, provider, external_id, task_type, title, url,
                   pipeline_status, priority, due_at, status, synced_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)
                 ON CONFLICT(account_id, external_id) DO UPDATE SET
                   task_type = excluded.task_type,
                   title = excluded.title,
                   url = excluded.url,
                   pipeline_status = excluded.pipeline_status,
                   priority = excluded.priority,
                   due_at = excluded.due_at,
                   status = excluded.status,
                   synced_at = excluded.synced_at",
                params![
                    t.id,
                    t.account_id,
                    t.provider,
                    t.external_id,
                    t.task_type,
                    t.title,
                    t.url,
                    t.pipeline_status,
                    t.priority,
                    t.due_at,
                    t.status,
                    t.synced_at,
                ],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn list_correlations(&self) -> Result<Vec<TaskCorrelationRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT source_task_id, target_task_id, correlation_source, confidence, created_at
             FROM task_correlations
             ORDER BY created_at ASC",
        )?;
        let rows = stmt
            .query_map([], |r| {
                Ok(TaskCorrelationRecord {
                    source_task_id: r.get(0)?,
                    target_task_id: r.get(1)?,
                    correlation_source: r.get(2)?,
                    confidence: r.get(3)?,
                    created_at: r.get(4)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn upsert_correlation(&self, corr: &TaskCorrelationRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO task_correlations (
               source_task_id, target_task_id, correlation_source, confidence, created_at
             ) VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(source_task_id, target_task_id) DO UPDATE SET
               correlation_source = excluded.correlation_source,
               confidence = excluded.confidence",
            params![
                corr.source_task_id,
                corr.target_task_id,
                corr.correlation_source,
                corr.confidence,
                corr.created_at,
            ],
        )?;
        Ok(())
    }

    pub fn delete_correlation(
        &self,
        source_task_id: &str,
        target_task_id: &str,
    ) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute(
            "DELETE FROM task_correlations WHERE source_task_id = ?1 AND target_task_id = ?2",
            params![source_task_id, target_task_id],
        )?;
        Ok(affected)
    }
}

pub struct DemandRepo {
    db: Database,
}

impl DemandRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    /// Strict FIFO ordering by received_at ASC (oldest first).
    pub fn list_fifo(&self, include_done: bool) -> Result<Vec<DemandItemRecord>, DbError> {
        let conn = self.db.lock()?;
        let sql = if include_done {
            "SELECT id, account_id, external_id, channel_id, thread_ts, requester, channel_label,
                    raw_preview, ai_summary, urgency_flag, received_at, status, resolved_at
             FROM demand_items
             ORDER BY received_at ASC, id ASC"
        } else {
            "SELECT id, account_id, external_id, channel_id, thread_ts, requester, channel_label,
                    raw_preview, ai_summary, urgency_flag, received_at, status, resolved_at
             FROM demand_items
             WHERE status IN ('queued', 'in_progress', 'deferred')
             ORDER BY received_at ASC, id ASC"
        };
        let mut stmt = conn.prepare(sql)?;
        let rows = stmt
            .query_map([], |r| {
                Ok(DemandItemRecord {
                    id: r.get(0)?,
                    account_id: r.get(1)?,
                    external_id: r.get(2)?,
                    channel_id: r.get(3)?,
                    thread_ts: r.get(4)?,
                    requester: r.get(5)?,
                    channel_label: r.get(6)?,
                    raw_preview: r.get(7)?,
                    ai_summary: r.get(8)?,
                    urgency_flag: r.get(9)?,
                    received_at: r.get(10)?,
                    status: r.get(11)?,
                    resolved_at: r.get(12)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn get(&self, id: &str) -> Result<Option<DemandItemRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT id, account_id, external_id, channel_id, thread_ts, requester, channel_label,
                        raw_preview, ai_summary, urgency_flag, received_at, status, resolved_at
                 FROM demand_items WHERE id = ?1",
                params![id],
                |r| {
                    Ok(DemandItemRecord {
                        id: r.get(0)?,
                        account_id: r.get(1)?,
                        external_id: r.get(2)?,
                        channel_id: r.get(3)?,
                        thread_ts: r.get(4)?,
                        requester: r.get(5)?,
                        channel_label: r.get(6)?,
                        raw_preview: r.get(7)?,
                        ai_summary: r.get(8)?,
                        urgency_flag: r.get(9)?,
                        received_at: r.get(10)?,
                        status: r.get(11)?,
                        resolved_at: r.get(12)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    }

    /// Idempotent upsert keyed by UNIQUE(account_id, external_id), preserving local status & resolved_at.
    pub fn upsert_many(&self, items: &[DemandItemRecord]) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        let tx = conn.unchecked_transaction()?;
        for d in items {
            tx.execute(
                "INSERT INTO demand_items (
                   id, account_id, external_id, channel_id, thread_ts, requester, channel_label,
                   raw_preview, ai_summary, urgency_flag, received_at, status, resolved_at
                 ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
                 ON CONFLICT(account_id, external_id) DO UPDATE SET
                   channel_id = excluded.channel_id,
                   thread_ts = excluded.thread_ts,
                   requester = excluded.requester,
                   channel_label = excluded.channel_label,
                   raw_preview = excluded.raw_preview,
                   ai_summary = COALESCE(excluded.ai_summary, demand_items.ai_summary),
                   urgency_flag = excluded.urgency_flag",
                params![
                    d.id,
                    d.account_id,
                    d.external_id,
                    d.channel_id,
                    d.thread_ts,
                    d.requester,
                    d.channel_label,
                    d.raw_preview,
                    d.ai_summary,
                    d.urgency_flag,
                    d.received_at,
                    d.status,
                    d.resolved_at,
                ],
            )?;
        }
        tx.commit()?;
        Ok(())
    }

    pub fn update_status(
        &self,
        id: &str,
        status: &str,
        resolved_at: Option<&str>,
    ) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute(
            "UPDATE demand_items SET status = ?1, resolved_at = ?2 WHERE id = ?3",
            params![status, resolved_at, id],
        )?;
        Ok(affected)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TimeOffEntryRecord {
    pub id: String,
    pub kind: String,
    pub start_date: String,
    pub end_date: String,
    pub label: String,
    pub created_at: String,
}

#[derive(Clone)]
pub struct TimeOffRepo {
    db: Database,
}

impl TimeOffRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn list_all(&self) -> Result<Vec<TimeOffEntryRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, kind, start_date, end_date, label, created_at
             FROM time_off_entries
             ORDER BY start_date ASC, id ASC",
        )?;
        let rows = stmt
            .query_map([], |r| {
                Ok(TimeOffEntryRecord {
                    id: r.get(0)?,
                    kind: r.get(1)?,
                    start_date: r.get(2)?,
                    end_date: r.get(3)?,
                    label: r.get(4)?,
                    created_at: r.get(5)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }

    pub fn find_for_date(&self, date: &str) -> Result<Option<TimeOffEntryRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT id, kind, start_date, end_date, label, created_at
                 FROM time_off_entries
                 WHERE start_date <= ?1 AND end_date >= ?1
                 ORDER BY start_date ASC, id ASC
                 LIMIT 1",
                params![date],
                |r| {
                    Ok(TimeOffEntryRecord {
                        id: r.get(0)?,
                        kind: r.get(1)?,
                        start_date: r.get(2)?,
                        end_date: r.get(3)?,
                        label: r.get(4)?,
                        created_at: r.get(5)?,
                    })
                },
            )
            .optional()?;
        Ok(row)
    }

    pub fn upsert(&self, entry: &TimeOffEntryRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO time_off_entries (id, kind, start_date, end_date, label, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET
               kind = excluded.kind,
               start_date = excluded.start_date,
               end_date = excluded.end_date,
               label = excluded.label",
            params![
                entry.id,
                entry.kind,
                entry.start_date,
                entry.end_date,
                entry.label,
                entry.created_at,
            ],
        )?;
        Ok(())
    }

    pub fn delete(&self, id: &str) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute("DELETE FROM time_off_entries WHERE id = ?1", params![id])?;
        Ok(affected)
    }

    pub fn clear_all(&self) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute("DELETE FROM time_off_entries", [])?;
        Ok(())
    }

    pub fn list_overlapping_range(
        &self,
        start_date: &str,
        end_date: &str,
    ) -> Result<Vec<TimeOffEntryRecord>, DbError> {
        let conn = self.db.lock()?;
        let mut stmt = conn.prepare(
            "SELECT id, kind, start_date, end_date, label, created_at
             FROM time_off_entries
             WHERE start_date <= ?2 AND end_date >= ?1
             ORDER BY start_date ASC, id ASC",
        )?;
        let rows = stmt
            .query_map(params![start_date, end_date], |r| {
                Ok(TimeOffEntryRecord {
                    id: r.get(0)?,
                    kind: r.get(1)?,
                    start_date: r.get(2)?,
                    end_date: r.get(3)?,
                    label: r.get(4)?,
                    created_at: r.get(5)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;
        Ok(rows)
    }
}
