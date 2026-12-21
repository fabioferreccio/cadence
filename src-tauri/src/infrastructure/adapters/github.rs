use std::sync::Arc;
use std::time::Duration as StdDuration;

use reqwest::Client;
use serde::Deserialize;

use crate::application::error::AppError;
use crate::application::ports::{BoxFuture, FetchedTask, SecretStore, TaskProvider};
use crate::domain::{TaskProviderKind, TaskStatus, TaskType};

const DEFAULT_GITHUB_API_URL: &str = "https://api.github.com";

#[derive(Debug, Deserialize)]
struct GitHubLabel {
    #[serde(default)]
    name: String,
}

#[derive(Debug, Deserialize)]
struct GitHubIssueItem {
    number: i64,
    #[serde(default)]
    title: String,
    #[serde(default)]
    html_url: String,
    #[serde(default)]
    state: String,
    #[serde(default)]
    pull_request: Option<serde_json::Value>,
    #[serde(default)]
    labels: Vec<GitHubLabel>,
}

fn infer_priority_from_labels(labels: &[GitHubLabel]) -> Option<String> {
    for l in labels {
        let lower = l.name.to_ascii_lowercase();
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

/// Pure JSON parser for GitHub `/issues` (includes both Issues and Pull Requests).
pub fn parse_github_issues_json(body: &str) -> Result<Vec<FetchedTask>, AppError> {
    let items: Vec<GitHubIssueItem> = serde_json::from_str(body)
        .map_err(|e| AppError::Provider(format!("invalid GitHub issues JSON: {e}")))?;
    Ok(items
        .into_iter()
        .map(|item| {
            let is_pr = item.pull_request.is_some();
            let status = if item.state.eq_ignore_ascii_case("closed") {
                TaskStatus::Done
            } else {
                TaskStatus::Open
            };
            FetchedTask {
                provider: TaskProviderKind::Github,
                external_id: format!("#{}", item.number),
                task_type: if is_pr {
                    TaskType::PullRequest
                } else {
                    TaskType::Issue
                },
                title: item.title.trim().to_string(),
                url: item.html_url,
                pipeline_status: None,
                priority: infer_priority_from_labels(&item.labels),
                due_at: None,
                status,
            }
        })
        .collect())
}

/// GitHub REST API adapter supporting `api.github.com` and GitHub Enterprise `base_url`.
/// PAT lives exclusively in `SecretStore` under `pat:{account_id}:token`.
pub struct GitHubAdapter {
    client: Client,
    secret_store: Arc<dyn SecretStore>,
}

impl GitHubAdapter {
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
            .unwrap_or(DEFAULT_GITHUB_API_URL)
            .trim_end_matches('/')
            .to_string()
    }
}

impl TaskProvider for GitHubAdapter {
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

            let resp = self
                .client
                .get(format!("{root}/issues"))
                .bearer_auth(&token)
                .header("User-Agent", "Cadence-Desktop")
                .header("Accept", "application/vnd.github+json")
                .query(&[("filter", "assigned"), ("state", "open")])
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("GitHub issues fetch failed: {e}")))?;

            if resp.status().as_u16() == 401 || resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "GitHub issues returned HTTP {}",
                    resp.status()
                )));
            }
            let body = resp
                .text()
                .await
                .map_err(|e| AppError::Provider(format!("GitHub issues read failed: {e}")))?;
            parse_github_issues_json(&body)
        })
    }
}
