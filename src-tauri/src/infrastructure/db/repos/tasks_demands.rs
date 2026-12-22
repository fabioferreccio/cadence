use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::infrastructure::db::connection::{Database, DbError};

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
