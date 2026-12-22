use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::infrastructure::db::connection::{Database, DbError};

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
