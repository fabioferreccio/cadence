use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::infrastructure::db::connection::{Database, DbError};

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

    pub fn get_by_id(&self, id: &str) -> Result<Option<ScheduleBlockRecord>, DbError> {
        let conn = self.db.lock()?;
        let row = conn
            .query_row(
                "SELECT id, workday_date, title, block_type, task_id, calendar_slot_id,
                        start_at, end_at, status, source
                 FROM schedule_blocks
                 WHERE id = ?1",
                params![id],
                |r| {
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
                },
            )
            .optional()?;
        Ok(row)
    }

    pub fn update_window(
        &self,
        id: &str,
        start_at: &str,
        end_at: &str,
        source: &str,
    ) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute(
            "UPDATE schedule_blocks
             SET start_at = ?1, end_at = ?2, source = ?3
             WHERE id = ?4",
            params![start_at, end_at, source, id],
        )?;
        Ok(affected)
    }

    pub fn delete_by_id(&self, id: &str) -> Result<usize, DbError> {
        let conn = self.db.lock()?;
        let affected = conn.execute("DELETE FROM schedule_blocks WHERE id = ?1", params![id])?;
        Ok(affected)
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
