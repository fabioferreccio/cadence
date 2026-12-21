use std::sync::Arc;
use std::time::Duration as StdDuration;

use reqwest::Client;
use serde::Deserialize;

use crate::application::error::AppError;
use crate::application::ports::{BoxFuture, FetchedTask, SecretStore, TaskProvider};
use crate::domain::{PipelineStatus, TaskProviderKind, TaskStatus, TaskType};

const DEFAULT_GITLAB_BASE_URL: &str = "https://gitlab.com";

#[derive(Debug, Deserialize)]
struct GitLabPipeline {
    #[serde(default)]
    status: String,
}

#[derive(Debug, Deserialize)]
struct GitLabMergeRequest {
    iid: i64,
    #[serde(default)]
    title: String,
    #[serde(default)]
    web_url: String,
    #[serde(default)]
    state: String,
    #[serde(default)]
    head_pipeline: Option<GitLabPipeline>,
}

#[derive(Debug, Deserialize)]
struct GitLabIssue {
    iid: i64,
    #[serde(default)]
    title: String,
    #[serde(default)]
    web_url: String,
    #[serde(default)]
    state: String,
    #[serde(default)]
    due_date: Option<String>,
    #[serde(default)]
    labels: Vec<String>,
}

pub fn map_gitlab_pipeline_status(status: &str) -> Option<PipelineStatus> {
    match status.trim().to_ascii_lowercase().as_str() {
        "success" => Some(PipelineStatus::Passing),
        "failed" | "canceled" => Some(PipelineStatus::Failed),
        "running" => Some(PipelineStatus::Running),
        "pending" | "created" | "waiting_for_resource" | "preparing" => {
            Some(PipelineStatus::Pending)
        }
        _ => None,
    }
}

fn map_gitlab_state(state: &str) -> TaskStatus {
    match state.trim().to_ascii_lowercase().as_str() {
        "closed" | "merged" => TaskStatus::Done,
        _ => TaskStatus::Open,
    }
}

fn infer_priority_from_labels(labels: &[String]) -> Option<String> {
    for l in labels {
        let lower = l.to_ascii_lowercase();
        if lower.contains("urgent") || lower.contains("p0") || lower.contains("critical") {
            return Some("urgent".to_string());
        }
        if lower.contains("high") || lower.contains("p1") {
            return Some("high".to_string());
        }
        if lower.contains("low") || lower.contains("p3") {
            return Some("low".to_string());
        }
    }
    None
}

/// Pure JSON parser for GitLab `/api/v4/merge_requests` responses.
pub fn parse_gitlab_mrs_json(body: &str) -> Result<Vec<FetchedTask>, AppError> {
    let items: Vec<GitLabMergeRequest> = serde_json::from_str(body)
        .map_err(|e| AppError::Provider(format!("invalid GitLab MR JSON: {e}")))?;
    Ok(items
        .into_iter()
        .map(|mr| FetchedTask {
            provider: TaskProviderKind::Gitlab,
            external_id: format!("!{}", mr.iid),
            task_type: TaskType::MergeRequest,
            title: mr.title.trim().to_string(),
            url: mr.web_url,
            pipeline_status: mr
                .head_pipeline
                .as_ref()
                .and_then(|p| map_gitlab_pipeline_status(&p.status)),
            priority: None,
            due_at: None,
            status: map_gitlab_state(&mr.state),
        })
        .collect())
}

/// Pure JSON parser for GitLab `/api/v4/issues` responses.
pub fn parse_gitlab_issues_json(body: &str) -> Result<Vec<FetchedTask>, AppError> {
    let items: Vec<GitLabIssue> = serde_json::from_str(body)
        .map_err(|e| AppError::Provider(format!("invalid GitLab Issues JSON: {e}")))?;
    Ok(items
        .into_iter()
        .map(|issue| {
            let due_at = issue.due_date.as_deref().map(|d| {
                if d.contains('T') {
                    d.to_string()
                } else {
                    format!("{d}T23:59:59Z")
                }
            });
            FetchedTask {
                provider: TaskProviderKind::Gitlab,
                external_id: format!("#{}", issue.iid),
                task_type: TaskType::Issue,
                title: issue.title.trim().to_string(),
                url: issue.web_url,
                pipeline_status: None,
                priority: infer_priority_from_labels(&issue.labels),
                due_at,
                status: map_gitlab_state(&issue.state),
            }
        })
        .collect())
}

/// GitLab REST API v4 adapter supporting both `gitlab.com` and self-hosted `base_url`.
/// PAT lives exclusively in `SecretStore` under `pat:{account_id}:token`.
pub struct GitLabAdapter {
    client: Client,
    secret_store: Arc<dyn SecretStore>,
}

impl GitLabAdapter {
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

    pub fn resolve_base_url(base_url: Option<&str>) -> String {
        base_url
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(DEFAULT_GITLAB_BASE_URL)
            .trim_end_matches('/')
            .to_string()
    }
}

impl TaskProvider for GitLabAdapter {
    fn fetch_assigned_tasks<'a>(
        &'a self,
        account_id: &'a str,
        base_url: Option<&'a str>,
    ) -> BoxFuture<'a, Result<Vec<FetchedTask>, AppError>> {
        Box::pin(async move {
            let token = self
                .secret_store
                .get_secret(&format!("pat:{account_id}:token"))?
                .ok_or_else(|| AppError::AuthExpired(account_id.to_string()))?;
            let root = Self::resolve_base_url(base_url);

            let mr_resp = self
                .client
                .get(format!("{root}/api/v4/merge_requests"))
                .header("PRIVATE-TOKEN", &token)
                .query(&[("scope", "assigned_to_me"), ("state", "opened")])
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("GitLab MR fetch failed: {e}")))?;

            if mr_resp.status().as_u16() == 401 || mr_resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !mr_resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "GitLab MRs returned HTTP {}",
                    mr_resp.status()
                )));
            }
            let mr_body = mr_resp
                .text()
                .await
                .map_err(|e| AppError::Provider(format!("GitLab MR read failed: {e}")))?;
            let mut tasks = parse_gitlab_mrs_json(&mr_body)?;

            let issue_resp = self
                .client
                .get(format!("{root}/api/v4/issues"))
                .header("PRIVATE-TOKEN", &token)
                .query(&[("scope", "assigned_to_me"), ("state", "opened")])
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("GitLab Issues fetch failed: {e}")))?;

            if issue_resp.status().is_success() {
                let issue_body = issue_resp
                    .text()
                    .await
                    .map_err(|e| AppError::Provider(format!("GitLab Issues read failed: {e}")))?;
                tasks.extend(parse_gitlab_issues_json(&issue_body)?);
            }

            Ok(tasks)
        })
    }
}
