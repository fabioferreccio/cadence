use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::domain::ai::AiAgentSkill;
use crate::domain::error::DomainError;
use crate::domain::holidays::{Holiday, HolidayScope};
use crate::domain::settings::WorkdaySettings;

pub const BACKUP_SCHEMA_VERSION: &str = "1.0";
pub const BACKUP_APP_ID: &str = "cadence";

const FORBIDDEN_SECRET_KEYS: &[&str] = &[
    "tokens",
    "secrets",
    "refresh_token",
    "access_token",
    "client_secret",
    "api_key",
    "password",
    "pat",
];

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum BackupScope {
    Full,
    Settings,
    Timecard,
}

impl BackupScope {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Full => "full",
            Self::Settings => "settings",
            Self::Timecard => "timecard",
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ImportMode {
    Merge,
    Replace,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct BackupSessionItem {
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
#[serde(deny_unknown_fields)]
pub struct BackupWellnessItem {
    pub workday_date: String,
    pub water_cups: i64,
    pub water_goal: i64,
    pub stretch_count: i64,
    pub stretch_goal: i64,
    pub pomodoros_done: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct BackupOvertimeItem {
    pub id: String,
    pub workday_date: String,
    pub started_at: String,
    pub ended_at: Option<String>,
    pub minutes_logged: i64,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct BackupBundle {
    pub schema_version: String,
    pub app: String,
    pub app_version: String,
    pub release_channel: String,
    pub scope: BackupScope,
    pub exported_at: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub workday_settings: Option<WorkdaySettings>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub holidays: Option<Vec<Holiday>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ai_agent_skills: Option<Vec<AiAgentSkill>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub workday_sessions: Option<Vec<BackupSessionItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub wellness_daily_logs: Option<Vec<BackupWellnessItem>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub overtime_logs: Option<Vec<BackupOvertimeItem>>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct PlannedBackupImport {
    pub mode: ImportMode,
    pub restored_sections: Vec<String>,
    pub warnings: Vec<String>,
    pub workday_settings: Option<WorkdaySettings>,
    pub holidays: Option<Vec<Holiday>>,
    pub ai_agent_skills: Option<Vec<AiAgentSkill>>,
    pub workday_sessions: Option<Vec<BackupSessionItem>>,
    pub wellness_daily_logs: Option<Vec<BackupWellnessItem>>,
    pub overtime_logs: Option<Vec<BackupOvertimeItem>>,
}

fn scan_forbidden_keys(value: &Value) -> Result<(), DomainError> {
    match value {
        Value::Object(map) => {
            for (k, v) in map {
                let lower = k.to_ascii_lowercase();
                if FORBIDDEN_SECRET_KEYS.iter().any(|f| *f == lower) {
                    return Err(DomainError::InvalidBackup(format!(
                        "forbidden secret field '{k}' detected"
                    )));
                }
                scan_forbidden_keys(v)?;
            }
        }
        Value::Array(items) => {
            for item in items {
                scan_forbidden_keys(item)?;
            }
        }
        _ => {}
    }
    Ok(())
}

fn parse_major_version(schema_version: &str) -> Result<u32, DomainError> {
    let mut parts = schema_version.split('.');
    let major = parts
        .next()
        .and_then(|s| s.parse::<u32>().ok())
        .ok_or_else(|| DomainError::IncompatibleBackupSchema(schema_version.to_string()))?;
    let _minor = parts
        .next()
        .and_then(|s| s.parse::<u32>().ok())
        .ok_or_else(|| DomainError::IncompatibleBackupSchema(schema_version.to_string()))?;
    if parts.next().is_some() {
        return Err(DomainError::IncompatibleBackupSchema(
            schema_version.to_string(),
        ));
    }
    Ok(major)
}

fn parse_semver_triplet(ver: &str) -> Option<(u32, u32, u32)> {
    let core = ver.split(['-', '+']).next()?;
    let mut parts = core.split('.');
    let major = parts.next()?.parse().ok()?;
    let minor = parts.next()?.parse().ok()?;
    let patch = parts.next()?.parse().ok()?;
    Some((major, minor, patch))
}

/// Parses and validates a raw backup JSON string, rejecting unknown fields, secret keys,
/// wrong `app`, or incompatible major `schema_version`. Returns the bundle and any warnings.
pub fn parse_and_validate_backup(
    raw_json: &str,
    current_app_version: &str,
) -> Result<(BackupBundle, Vec<String>), DomainError> {
    let raw_value: Value = serde_json::from_str(raw_json)
        .map_err(|e| DomainError::InvalidBackup(format!("malformed JSON: {e}")))?;

    if !raw_value.is_object() {
        return Err(DomainError::InvalidBackup(
            "backup root must be a JSON object".to_string(),
        ));
    }

    scan_forbidden_keys(&raw_value)?;

    let bundle: BackupBundle = serde_json::from_value(raw_value)
        .map_err(|e| DomainError::InvalidBackup(format!("schema mismatch: {e}")))?;

    if bundle.app != BACKUP_APP_ID {
        return Err(DomainError::InvalidBackup(format!(
            "invalid app identifier '{}'",
            bundle.app
        )));
    }

    let major = parse_major_version(&bundle.schema_version)?;
    if major != 1 {
        return Err(DomainError::IncompatibleBackupSchema(bundle.schema_version));
    }

    let has_any_section = bundle.workday_settings.is_some()
        || bundle.holidays.is_some()
        || bundle.ai_agent_skills.is_some()
        || bundle.workday_sessions.is_some()
        || bundle.wellness_daily_logs.is_some()
        || bundle.overtime_logs.is_some();
    if !has_any_section {
        return Err(DomainError::InvalidBackup(
            "backup contains no recognized sections".to_string(),
        ));
    }

    if let Some(ref settings) = bundle.workday_settings {
        settings.validate()?;
    }
    if let Some(ref holidays) = bundle.holidays {
        for h in holidays {
            h.validate()?;
        }
    }

    let mut warnings = Vec::new();
    if let (Some(backup_ver), Some(curr_ver)) = (
        parse_semver_triplet(&bundle.app_version),
        parse_semver_triplet(current_app_version),
    ) {
        if backup_ver > curr_ver {
            warnings.push(format!(
                "Backup was exported by a newer version of Cadence ({} > {current_app_version}); verify restored settings.",
                bundle.app_version
            ));
        }
    }

    Ok((bundle, warnings))
}

#[derive(Debug, Clone)]
pub struct ExistingBackupState {
    pub holidays: Vec<Holiday>,
    pub ai_agent_skills: Vec<AiAgentSkill>,
    pub workday_sessions: Vec<BackupSessionItem>,
    pub wellness_daily_logs: Vec<BackupWellnessItem>,
    pub overtime_logs: Vec<BackupOvertimeItem>,
}

/// Pure planner computing the exact merged or replaced state for a validated backup bundle.
pub fn plan_backup_import(
    bundle: BackupBundle,
    mode: ImportMode,
    existing: &ExistingBackupState,
    mut warnings: Vec<String>,
) -> PlannedBackupImport {
    let mut restored_sections = Vec::new();

    let workday_settings = if let Some(s) = bundle.workday_settings {
        restored_sections.push("workday_settings".to_string());
        Some(s)
    } else {
        None
    };

    let holidays = bundle.holidays.map(|incoming| {
        restored_sections.push("holidays".to_string());
        match mode {
            ImportMode::Replace => {
                let mut out = incoming;
                out.sort_by_key(|h| h.key());
                out
            }
            ImportMode::Merge => {
                let mut map: BTreeMap<(String, String, u8, HolidayScope), Holiday> =
                    BTreeMap::new();
                for h in &existing.holidays {
                    map.insert(
                        (
                            h.date.clone(),
                            h.country_code.to_ascii_uppercase(),
                            h.scope.precedence_rank(),
                            h.scope,
                        ),
                        h.clone(),
                    );
                }
                for h in incoming {
                    map.insert(
                        (
                            h.date.clone(),
                            h.country_code.to_ascii_uppercase(),
                            h.scope.precedence_rank(),
                            h.scope,
                        ),
                        h,
                    );
                }
                map.into_values().collect()
            }
        }
    });

    let ai_agent_skills = bundle.ai_agent_skills.map(|incoming| {
        restored_sections.push("ai_agent_skills".to_string());
        match mode {
            ImportMode::Replace => incoming,
            ImportMode::Merge => {
                let mut map: BTreeMap<String, AiAgentSkill> = BTreeMap::new();
                for s in &existing.ai_agent_skills {
                    map.insert(s.id.clone(), s.clone());
                }
                for s in incoming {
                    map.insert(s.id.clone(), s);
                }
                map.into_values().collect()
            }
        }
    });

    let workday_sessions = bundle.workday_sessions.map(|incoming| {
        restored_sections.push("workday_sessions".to_string());
        match mode {
            ImportMode::Replace => incoming,
            ImportMode::Merge => {
                let mut map: BTreeMap<String, BackupSessionItem> = BTreeMap::new();
                for s in &existing.workday_sessions {
                    map.insert(s.workday_date.clone(), s.clone());
                }
                for s in incoming {
                    map.insert(s.workday_date.clone(), s);
                }
                map.into_values().collect()
            }
        }
    });

    let wellness_daily_logs = bundle.wellness_daily_logs.map(|incoming| {
        restored_sections.push("wellness_daily_logs".to_string());
        match mode {
            ImportMode::Replace => incoming,
            ImportMode::Merge => {
                let mut map: BTreeMap<String, BackupWellnessItem> = BTreeMap::new();
                for w in &existing.wellness_daily_logs {
                    map.insert(w.workday_date.clone(), w.clone());
                }
                for w in incoming {
                    map.insert(w.workday_date.clone(), w);
                }
                map.into_values().collect()
            }
        }
    });

    let overtime_logs = bundle.overtime_logs.map(|incoming| {
        restored_sections.push("overtime_logs".to_string());
        match mode {
            ImportMode::Replace => incoming,
            ImportMode::Merge => {
                let mut map: BTreeMap<String, BackupOvertimeItem> = BTreeMap::new();
                for o in &existing.overtime_logs {
                    map.insert(o.id.clone(), o.clone());
                }
                for o in incoming {
                    map.insert(o.id.clone(), o);
                }
                map.into_values().collect()
            }
        }
    });

    // Drop any orphan wellness/overtime rows whose parent workday_session is missing
    // to preserve SQLite FK integrity during atomic replace/merge restores.
    let valid_dates: Option<std::collections::BTreeSet<String>> = workday_sessions
        .as_ref()
        .map(|sessions| sessions.iter().map(|s| s.workday_date.clone()).collect());

    let wellness_daily_logs = wellness_daily_logs.map(|items| {
        if let Some(ref dates) = valid_dates {
            let before = items.len();
            let filtered: Vec<_> = items
                .into_iter()
                .filter(|w| dates.contains(&w.workday_date))
                .collect();
            if filtered.len() < before {
                warnings.push(format!(
                    "Skipped {} wellness log(s) missing parent workday_session.",
                    before - filtered.len()
                ));
            }
            filtered
        } else {
            items
        }
    });

    let overtime_logs = overtime_logs.map(|items| {
        if let Some(ref dates) = valid_dates {
            let before = items.len();
            let filtered: Vec<_> = items
                .into_iter()
                .filter(|o| dates.contains(&o.workday_date))
                .collect();
            if filtered.len() < before {
                warnings.push(format!(
                    "Skipped {} overtime log(s) missing parent workday_session.",
                    before - filtered.len()
                ));
            }
            filtered
        } else {
            items
        }
    });

    PlannedBackupImport {
        mode,
        restored_sections,
        warnings,
        workday_settings,
        holidays,
        ai_agent_skills,
        workday_sessions,
        wellness_daily_logs,
        overtime_logs,
    }
}
