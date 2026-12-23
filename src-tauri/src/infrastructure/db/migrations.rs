use std::path::{Path, PathBuf};

use chrono::Utc;
use rusqlite::Connection;

use crate::infrastructure::db::connection::DbError;

pub struct Migration {
    pub version: i64,
    pub name: &'static str,
    pub sql: &'static str,
}

pub const MIGRATIONS: &[Migration] = &[
    Migration {
        version: 1,
        name: "001_initial_schema",
        sql: include_str!("../../../migrations/001_initial_schema.sql"),
    },
    Migration {
        version: 2,
        name: "002_ui_preferences",
        sql: include_str!("../../../migrations/002_ui_preferences.sql"),
    },
    Migration {
        version: 3,
        name: "003_v020_local_ai_settings",
        sql: include_str!("../../../migrations/003_v020_local_ai_settings.sql"),
    },
    Migration {
        version: 4,
        name: "004_v030_account_write_scope",
        sql: include_str!("../../../migrations/004_v030_account_write_scope.sql"),
    },
    Migration {
        version: 5,
        name: "005_v040_timecard_adjustments_and_time_off",
        sql: include_str!("../../../migrations/005_v040_timecard_adjustments_and_time_off.sql"),
    },
    Migration {
        version: 6,
        name: "006_v050_living_workday",
        sql: include_str!("../../../migrations/006_v050_living_workday.sql"),
    },
    Migration {
        version: 7,
        name: "007_v061_half_day_off",
        sql: include_str!("../../../migrations/007_v061_half_day_off.sql"),
    },
];

pub fn ensure_schema_migrations_table(conn: &Connection) -> Result<(), DbError> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
           version INTEGER PRIMARY KEY,
           name TEXT NOT NULL,
           applied_at TEXT NOT NULL
         );",
    )?;
    Ok(())
}

pub fn current_schema_version(conn: &Connection) -> Result<i64, DbError> {
    ensure_schema_migrations_table(conn)?;
    let ver: Option<i64> =
        conn.query_row("SELECT MAX(version) FROM schema_migrations", [], |r| {
            r.get(0)
        })?;
    Ok(ver.unwrap_or(0))
}

pub fn backup_path_for_version(db_path: &Path, version: i64) -> PathBuf {
    let file_name = db_path
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("cadence.db");
    db_path.with_file_name(format!("{file_name}.bak.{version}"))
}

fn create_pre_migration_backup(db_path: &Path, version: i64) -> Result<(), DbError> {
    let meta = std::fs::metadata(db_path)?;
    if meta.len() == 0 {
        return Ok(());
    }
    let backup = backup_path_for_version(db_path, version);
    std::fs::copy(db_path, backup).map_err(|source| DbError::BackupFailed { version, source })?;
    Ok(())
}

pub fn run_migrations(conn: &Connection, db_path: Option<&Path>) -> Result<Vec<i64>, DbError> {
    run_migration_slice(conn, db_path, MIGRATIONS)
}

pub fn run_migration_slice(
    conn: &Connection,
    db_path: Option<&Path>,
    migrations: &[Migration],
) -> Result<Vec<i64>, DbError> {
    ensure_schema_migrations_table(conn)?;
    let current = current_schema_version(conn)?;

    let pending: Vec<&Migration> = migrations.iter().filter(|m| m.version > current).collect();
    if pending.is_empty() {
        return Ok(Vec::new());
    }

    // Snapshot existing on-disk database before applying any forward migration.
    if current > 0 {
        if let Some(path) = db_path {
            if path.exists() {
                create_pre_migration_backup(path, current)?;
            }
        }
    }

    let mut applied = Vec::with_capacity(pending.len());
    for migration in pending {
        let tx = conn.unchecked_transaction()?;
        tx.execute_batch(migration.sql)?;
        let now_utc = Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string();
        tx.execute(
            "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?1, ?2, ?3)",
            rusqlite::params![migration.version, migration.name, now_utc],
        )?;
        tx.commit()?;
        applied.push(migration.version);
    }

    Ok(applied)
}
