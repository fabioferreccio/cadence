use std::sync::Arc;
use std::time::Duration as StdDuration;

use chrono::{TimeZone, Utc};
use reqwest::Client;
use serde::Deserialize;

use crate::application::error::AppError;
use crate::application::ports::{BoxFuture, FetchedTask, SecretStore, TaskProvider};
use crate::domain::{TaskProviderKind, TaskStatus, TaskType};

const CLICKUP_API_BASE: &str = "https://api.clickup.com/api/v2";

#[derive(Debug, Deserialize)]
struct ClickUpTeamsResponse {
    #[serde(default)]
    teams: Vec<ClickUpTeam>,
}

#[derive(Debug, Deserialize)]
struct ClickUpTeam {
    id: String,
}

#[derive(Debug, Deserialize)]
struct ClickUpTasksResponse {
    #[serde(default)]
    tasks: Vec<ClickUpTaskItem>,
}

#[derive(Debug, Deserialize)]
struct ClickUpStatus {
    #[serde(default)]
    status: String,
    #[serde(rename = "type", default)]
    status_type: String,
}

#[derive(Debug, Deserialize)]
struct ClickUpPriority {
    #[serde(default)]
    priority: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ClickUpTaskItem {
    id: String,
    #[serde(default)]
    custom_id: Option<String>,
    #[serde(default)]
    name: String,
    #[serde(default)]
    url: String,
    #[serde(default)]
    status: Option<ClickUpStatus>,
    #[serde(default)]
    priority: Option<ClickUpPriority>,
    #[serde(default)]
    due_date: Option<serde_json::Value>,
}

fn parse_clickup_due_ms(val: Option<&serde_json::Value>) -> Option<String> {
    let ms = match val? {
        serde_json::Value::String(s) => s.trim().parse::<i64>().ok()?,
        serde_json::Value::Number(n) => n.as_i64()?,
        _ => return None,
    };
    let dt = Utc.timestamp_millis_opt(ms).single()?;
    Some(dt.format("%Y-%m-%dT%H:%M:%SZ").to_string())
}

fn map_clickup_priority(p: Option<&ClickUpPriority>) -> Option<String> {
    let raw = p?.priority.as_deref()?.trim().to_ascii_lowercase();
    match raw.as_str() {
        "1" | "urgent" => Some("urgent".to_string()),
        "2" | "high" => Some("high".to_string()),
        "3" | "normal" => Some("normal".to_string()),
        "4" | "low" => Some("low".to_string()),
        other if !other.is_empty() => Some(other.to_string()),
        _ => None,
    }
}

fn map_clickup_status(s: Option<&ClickUpStatus>) -> TaskStatus {
    let Some(st) = s else {
        return TaskStatus::Open;
    };
    let st_type = st.status_type.trim().to_ascii_lowercase();
    let st_name = st.status.trim().to_ascii_lowercase();
    if st_type == "closed" || st_type == "done" || st_name == "done" || st_name == "closed" {
        TaskStatus::Done
    } else if st_name.contains("progress")
        || st_name.contains("doing")
        || st_name.contains("review")
    {
        TaskStatus::InProgress
    } else {
        TaskStatus::Open
    }
}

/// Pure JSON parser for ClickUp `/api/v2/team/{team_id}/task` responses.
pub fn parse_clickup_tasks_json(body: &str) -> Result<Vec<FetchedTask>, AppError> {
    let parsed: ClickUpTasksResponse = serde_json::from_str(body)
        .map_err(|e| AppError::Provider(format!("invalid ClickUp tasks JSON: {e}")))?;
    Ok(parsed
        .tasks
        .into_iter()
        .map(|t| {
            let ext_id = t.custom_id.filter(|s| !s.trim().is_empty()).unwrap_or(t.id);
            FetchedTask {
                provider: TaskProviderKind::Clickup,
                external_id: ext_id,
                task_type: TaskType::Task,
                title: t.name.trim().to_string(),
                url: t.url,
                pipeline_status: None,
                priority: map_clickup_priority(t.priority.as_ref()),
                due_at: parse_clickup_due_ms(t.due_date.as_ref()),
                status: map_clickup_status(t.status.as_ref()),
            }
        })
        .collect())
}

/// ClickUp REST API v2 adapter.
/// PAT lives exclusively in `SecretStore` under `pat:{account_id}:token`.
pub struct ClickUpAdapter {
    client: Client,
    secret_store: Arc<dyn SecretStore>,
}

impl ClickUpAdapter {
    pub fn new(secret_store: Arc<dyn SecretStore>) -> Self {
        let client = Client::builder()
            .timeout(StdDuration::from_secs(10))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self {
            client,
            secret_store,
        }
    }
}

impl TaskProvider for ClickUpAdapter {
    fn fetch_assigned_tasks<'a>(
        &'a self,
        account_id: &'a str,
        _base_url: Option<&'a str>,
    ) -> BoxFuture<'a, Result<Vec<FetchedTask>, AppError>> {
        Box::pin(async move {
            let token = self
                .secret_store
                .get_secret(&format!("pat:{account_id}:token"))?
                .ok_or_else(|| AppError::AuthExpired(account_id.to_string()))?;

            let team_resp = self
                .client
                .get(format!("{CLICKUP_API_BASE}/team"))
                .header("Authorization", &token)
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("ClickUp team fetch failed: {e}")))?;

            if team_resp.status().as_u16() == 401 || team_resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !team_resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "ClickUp teams returned HTTP {}",
                    team_resp.status()
                )));
            }
            let team_body = team_resp
                .text()
                .await
                .map_err(|e| AppError::Provider(format!("ClickUp team read failed: {e}")))?;
            let teams: ClickUpTeamsResponse = serde_json::from_str(&team_body)
                .map_err(|e| AppError::Provider(format!("invalid ClickUp teams JSON: {e}")))?;

            let mut all_tasks = Vec::new();
            for team in teams.teams {
                let task_resp = self
                    .client
                    .get(format!("{CLICKUP_API_BASE}/team/{}/task", team.id))
                    .header("Authorization", &token)
                    .query(&[("include_closed", "false")])
                    .send()
                    .await
                    .map_err(|e| AppError::Provider(format!("ClickUp tasks fetch failed: {e}")))?;
                if !task_resp.status().is_success() {
                    continue;
                }
                let task_body = task_resp
                    .text()
                    .await
                    .map_err(|e| AppError::Provider(format!("ClickUp tasks read failed: {e}")))?;
                if let Ok(mut items) = parse_clickup_tasks_json(&task_body) {
                    all_tasks.append(&mut items);
                }
            }

            Ok(all_tasks)
        })
    }
}
