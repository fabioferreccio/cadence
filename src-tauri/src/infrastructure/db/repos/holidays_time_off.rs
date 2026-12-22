use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::infrastructure::db::connection::{Database, DbError};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct HolidayRecord {
    pub date: String,
    pub country_code: String,
    pub scope: String,
    pub name: String,
    pub source: String,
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
