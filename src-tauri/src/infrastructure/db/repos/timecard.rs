use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::infrastructure::db::connection::{Database, DbError};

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

    pub fn cumulative_balance_since(&self, start_date: &str) -> Result<i64, DbError> {
        let conn = self.db.lock()?;
        let total: i64 = conn.query_row(
            "SELECT COALESCE(SUM(balance_min), 0)
             FROM workday_sessions
             WHERE workday_date >= ?1
               AND (status = 'ended' OR adjustment_reason IS NOT NULL)",
            params![start_date],
            |r| r.get(0),
        )?;
        Ok(total)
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

    pub fn delete_overtime_log(&self, id: &str) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute("DELETE FROM overtime_logs WHERE id = ?1", params![id])?;
        Ok(affected)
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
