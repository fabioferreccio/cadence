use std::cmp::Ordering;
use std::collections::BTreeSet;
use std::str::FromStr;

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TaskProviderKind {
    Gitlab,
    Github,
    Clickup,
}

impl TaskProviderKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Gitlab => "gitlab",
            Self::Github => "github",
            Self::Clickup => "clickup",
        }
    }
}

impl FromStr for TaskProviderKind {
    type Err = ();

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "gitlab" => Ok(Self::Gitlab),
            "github" => Ok(Self::Github),
            "clickup" => Ok(Self::Clickup),
            _ => Err(()),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TaskType {
    Issue,
    MergeRequest,
    PullRequest,
    Task,
}

impl TaskType {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Issue => "issue",
            Self::MergeRequest => "merge_request",
            Self::PullRequest => "pull_request",
            Self::Task => "task",
        }
    }
}

impl FromStr for TaskType {
    type Err = ();

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "issue" => Ok(Self::Issue),
            "merge_request" => Ok(Self::MergeRequest),
            "pull_request" => Ok(Self::PullRequest),
            "task" => Ok(Self::Task),
            _ => Err(()),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum PipelineStatus {
    Passing,
    Failed,
    Running,
    Pending,
}

impl PipelineStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Passing => "passing",
            Self::Failed => "failed",
            Self::Running => "running",
            Self::Pending => "pending",
        }
    }
}

impl FromStr for PipelineStatus {
    type Err = ();

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "passing" => Ok(Self::Passing),
            "failed" => Ok(Self::Failed),
            "running" => Ok(Self::Running),
            "pending" => Ok(Self::Pending),
            _ => Err(()),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TaskStatus {
    Open,
    InProgress,
    Done,
}

impl TaskStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Open => "open",
            Self::InProgress => "in_progress",
            Self::Done => "done",
        }
    }
}

impl FromStr for TaskStatus {
    type Err = ();

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "open" => Ok(Self::Open),
            "in_progress" => Ok(Self::InProgress),
            "done" => Ok(Self::Done),
            _ => Err(()),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DomainTask {
    pub id: String,
    pub provider: TaskProviderKind,
    pub external_id: String,
    pub title: String,
    pub pipeline_status: Option<PipelineStatus>,
    pub priority: Option<String>,
    pub due_at: Option<String>,
    pub status: TaskStatus,
}

#[derive(Debug, Clone, PartialEq)]
pub struct CorrelationCandidate {
    pub source_task_id: String,
    pub target_task_id: String,
    pub confidence: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TaskRankItem {
    pub task_id: String,
    pub rank: usize,
    pub reason: String,
}

fn is_token_boundary(ch: Option<char>) -> bool {
    match ch {
        None => true,
        Some(c) => !c.is_ascii_alphanumeric() && c != '_',
    }
}

fn contains_token_case_insensitive(haystack: &str, needle: &str) -> bool {
    if needle.is_empty() {
        return false;
    }
    let hay_lower = haystack.to_ascii_lowercase();
    let needle_lower = needle.to_ascii_lowercase();
    let mut start = 0;
    while let Some(pos) = hay_lower[start..].find(&needle_lower) {
        let abs_pos = start + pos;
        let end_pos = abs_pos + needle_lower.len();
        let before = hay_lower[..abs_pos].chars().next_back();
        let after = hay_lower[end_pos..].chars().next();
        if is_token_boundary(before) && is_token_boundary(after) {
            return true;
        }
        start = abs_pos + 1;
        if start >= hay_lower.len() {
            break;
        }
    }
    false
}

fn match_clickup_confidence(dev_haystack: &str, clickup_external_id: &str) -> Option<f64> {
    let raw_id = clickup_external_id.trim();
    if raw_id.is_empty() {
        return None;
    }
    let bare_id = raw_id
        .strip_prefix("CU-")
        .or_else(|| raw_id.strip_prefix("cu-"))
        .unwrap_or(raw_id);
    if bare_id.is_empty() {
        return None;
    }

    let url_pattern = format!("clickup.com/t/{bare_id}");
    if dev_haystack
        .to_ascii_lowercase()
        .contains(&url_pattern.to_ascii_lowercase())
    {
        return Some(0.95);
    }

    let cu_pattern = format!("cu-{bare_id}");
    if contains_token_case_insensitive(dev_haystack, &cu_pattern) {
        return Some(0.92);
    }

    if bare_id.chars().all(|c| c.is_ascii_digit()) {
        let hash_pattern = format!("#{bare_id}");
        if contains_token_case_insensitive(dev_haystack, &hash_pattern) {
            return Some(0.80);
        }
    }

    None
}

/// Pure deterministic cross-platform correlation between Dev tasks (GitLab/GitHub)
/// and ClickUp tasks based on `CU-<id>`, `#<id>` (numeric), or `clickup.com/t/<id>`.
/// Guarantees no self-links and no duplicate pairs.
pub fn correlate_tasks(
    dev_tasks: &[DomainTask],
    clickup_tasks: &[DomainTask],
) -> Vec<CorrelationCandidate> {
    let mut seen: BTreeSet<(String, String)> = BTreeSet::new();
    let mut results = Vec::new();

    for dev in dev_tasks {
        let haystack = format!("{} {}", dev.title, dev.external_id);
        for cu in clickup_tasks {
            if dev.id == cu.id {
                continue;
            }
            if let Some(confidence) = match_clickup_confidence(&haystack, &cu.external_id) {
                let key = (dev.id.clone(), cu.id.clone());
                if seen.insert(key) {
                    results.push(CorrelationCandidate {
                        source_task_id: dev.id.clone(),
                        target_task_id: cu.id.clone(),
                        confidence,
                    });
                }
            }
        }
    }

    results
}

fn priority_weight(priority: Option<&str>) -> u8 {
    match priority.map(|p| p.trim().to_ascii_lowercase()).as_deref() {
        Some("urgent") | Some("p0") | Some("critical") => 0,
        Some("high") | Some("p1") => 1,
        Some("normal") | Some("medium") | Some("p2") => 2,
        Some("low") | Some("p3") => 3,
        _ => 4,
    }
}

fn status_weight(status: TaskStatus) -> u8 {
    match status {
        TaskStatus::InProgress => 0,
        TaskStatus::Open => 1,
        TaskStatus::Done => 2,
    }
}

/// Deterministic task ranker:
/// 1. `pipeline_status == Some(Failed)` first
/// 2. Earliest `due_at`
/// 3. Highest `priority` (`urgent` > `high` > `normal` > `low`)
/// 4. `in_progress` over `open` over `done`
pub fn rank_tasks_deterministic(tasks: &[DomainTask]) -> Vec<TaskRankItem> {
    let mut ordered: Vec<&DomainTask> = tasks.iter().collect();
    ordered.sort_by(|a, b| {
        let a_failed = a.pipeline_status == Some(PipelineStatus::Failed);
        let b_failed = b.pipeline_status == Some(PipelineStatus::Failed);
        b_failed
            .cmp(&a_failed)
            .then_with(|| match (&a.due_at, &b.due_at) {
                (Some(da), Some(db)) => da.cmp(db),
                (Some(_), None) => Ordering::Less,
                (None, Some(_)) => Ordering::Greater,
                (None, None) => Ordering::Equal,
            })
            .then_with(|| {
                priority_weight(a.priority.as_deref()).cmp(&priority_weight(b.priority.as_deref()))
            })
            .then_with(|| status_weight(a.status).cmp(&status_weight(b.status)))
            .then_with(|| a.id.cmp(&b.id))
    });

    ordered
        .into_iter()
        .enumerate()
        .map(|(idx, task)| {
            let reason = if task.pipeline_status == Some(PipelineStatus::Failed) {
                "Failed CI pipeline requires immediate attention".to_string()
            } else if let Some(ref due) = task.due_at {
                format!("Upcoming due date ({due})")
            } else if let Some(ref prio) = task.priority {
                format!("Priority: {prio}")
            } else if task.status == TaskStatus::InProgress {
                "Currently in progress".to_string()
            } else {
                "Open backlog item".to_string()
            };
            TaskRankItem {
                task_id: task.id.clone(),
                rank: idx + 1,
                reason,
            }
        })
        .collect()
}
