use std::collections::{BTreeMap, BTreeSet};
use std::str::FromStr;

use serde::{Deserialize, Serialize};
use url::{Host, Url};

use crate::domain::error::DomainError;
use crate::domain::settings::parse_hh_mm;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum LocalAiProviderKind {
    Ollama,
    OpenaiCompatible,
}

impl LocalAiProviderKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Ollama => "ollama",
            Self::OpenaiCompatible => "openai_compatible",
        }
    }
}

impl FromStr for LocalAiProviderKind {
    type Err = DomainError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "ollama" => Ok(Self::Ollama),
            "openai_compatible" => Ok(Self::OpenaiCompatible),
            other => Err(DomainError::InvalidAiUrl(format!(
                "unsupported provider '{other}'"
            ))),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LocalAiConfig {
    pub enabled: bool,
    pub provider: LocalAiProviderKind,
    pub base_url: String,
    pub model: String,
    pub updated_at: String,
}

impl LocalAiConfig {
    pub fn validate(&self) -> Result<(), DomainError> {
        validate_loopback_url(&self.base_url)?;
        if self.model.trim().is_empty() {
            return Err(DomainError::InvalidAiUrl(
                "model name cannot be empty".to_string(),
            ));
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LocalAiHealth {
    pub online: bool,
    pub mode: String, // "local_ai" | "deterministic"
    pub latency_ms: Option<u64>,
    pub message: String,
}

impl LocalAiHealth {
    pub fn deterministic(message: impl Into<String>, latency_ms: Option<u64>) -> Self {
        Self {
            online: false,
            mode: "deterministic".to_string(),
            latency_ms,
            message: message.into(),
        }
    }

    pub fn online(message: impl Into<String>, latency_ms: u64) -> Self {
        Self {
            online: true,
            mode: "local_ai".to_string(),
            latency_ms: Some(latency_ms),
            message: message.into(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(deny_unknown_fields)]
pub struct AiAgentSkill {
    pub id: String,
    pub name: String,
    pub file_name: String,
    pub model_override: Option<String>,
    pub temperature: f64,
    pub system_prompt: String,
    pub is_enabled: bool,
    pub updated_at: String,
}

impl AiAgentSkill {
    pub fn validate(&self) -> Result<(), DomainError> {
        if self.id.trim().is_empty() || self.name.trim().is_empty() {
            return Err(DomainError::InvalidSkillMarkdown(
                "skill id and name cannot be empty".to_string(),
            ));
        }
        if !(0.0..=1.0).contains(&self.temperature) {
            return Err(DomainError::InvalidSkillMarkdown(
                "skill temperature must be between 0.0 and 1.0".to_string(),
            ));
        }
        if self.file_name.trim().is_empty()
            || self.file_name.contains('/')
            || self.file_name.contains('\\')
            || self.file_name.contains("..")
        {
            return Err(DomainError::InvalidSkillMarkdown(
                "skill file_name must be a safe basename".to_string(),
            ));
        }
        validate_skill_markdown(&self.system_prompt)
    }
}

pub struct BuiltInSkillSpec {
    pub id: &'static str,
    pub name: &'static str,
    pub file_name: &'static str,
    pub temperature: f64,
    pub markdown: &'static str,
}

pub const BUILTIN_SKILLS: &[BuiltInSkillSpec] = &[
    BuiltInSkillSpec {
        id: "rebalancer",
        name: "Day Rebalancer",
        file_name: "rebalancer.md",
        temperature: 0.2,
        markdown: include_str!("../../skills/rebalancer.md"),
    },
    BuiltInSkillSpec {
        id: "slack_drafter",
        name: "Slack Drafter",
        file_name: "slack-drafter.md",
        temperature: 0.3,
        markdown: include_str!("../../skills/slack-drafter.md"),
    },
    BuiltInSkillSpec {
        id: "task_triager",
        name: "Task Triager",
        file_name: "task-triager.md",
        temperature: 0.2,
        markdown: include_str!("../../skills/task-triager.md"),
    },
    BuiltInSkillSpec {
        id: "meeting_prep",
        name: "Meeting Prep",
        file_name: "meeting-prep.md",
        temperature: 0.2,
        markdown: include_str!("../../skills/meeting-prep.md"),
    },
];

pub fn build_default_skills(updated_at: &str) -> Vec<AiAgentSkill> {
    BUILTIN_SKILLS
        .iter()
        .map(|spec| AiAgentSkill {
            id: spec.id.to_string(),
            name: spec.name.to_string(),
            file_name: spec.file_name.to_string(),
            model_override: None,
            temperature: spec.temperature,
            system_prompt: spec.markdown.to_string(),
            is_enabled: true,
            updated_at: updated_at.to_string(),
        })
        .collect()
}

/// Strictly validates that a Local AI base URL targets ONLY loopback hosts:
/// `localhost`, `127.0.0.1`, `[::1]`, or `::1` over `http` or `https`.
pub fn validate_loopback_url(raw: &str) -> Result<String, DomainError> {
    let trimmed = raw.trim();
    let parsed = Url::parse(trimmed).map_err(|_| DomainError::InvalidAiUrl(trimmed.to_string()))?;

    if !matches!(parsed.scheme(), "http" | "https") {
        return Err(DomainError::InvalidAiUrl(trimmed.to_string()));
    }
    if !parsed.username().is_empty() || parsed.password().is_some() {
        return Err(DomainError::InvalidAiUrl(trimmed.to_string()));
    }

    let is_loopback = match parsed.host() {
        Some(Host::Domain(domain)) => domain.eq_ignore_ascii_case("localhost"),
        Some(Host::Ipv4(ip)) => ip.octets() == [127, 0, 0, 1],
        Some(Host::Ipv6(ip)) => ip.is_loopback(),
        None => false,
    };

    if !is_loopback {
        return Err(DomainError::InvalidAiUrl(trimmed.to_string()));
    }

    Ok(trimmed.trim_end_matches('/').to_string())
}

/// Wraps untrusted external text (calendar titles, Slack messages, PR descriptions) inside
/// `<untrusted_input label="...">...</untrusted_input>`, neutralizing embedded delimiter tags.
pub fn wrap_untrusted_input(label: &str, text: &str) -> String {
    let safe_label: String = label
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '_' || *c == '-')
        .collect();
    let mut sanitized = text.to_string();
    // Case-insensitive neutralization of closing/opening sandbox delimiters.
    for needle in ["</untrusted_input", "<untrusted_input"] {
        sanitized = replace_case_insensitive(&sanitized, needle, "[ESCAPED_TAG");
    }
    format!("<untrusted_input label=\"{safe_label}\">{sanitized}</untrusted_input>")
}

fn replace_case_insensitive(haystack: &str, needle_lower: &str, replacement: &str) -> String {
    let lower = haystack.to_ascii_lowercase();
    let needle_bytes = needle_lower.as_bytes();
    let mut out = String::with_capacity(haystack.len());
    let mut cursor = 0;

    while cursor < haystack.len() {
        if let Some(pos) = lower[cursor..].find(needle_lower) {
            let abs = cursor + pos;
            out.push_str(&haystack[cursor..abs]);
            out.push_str(replacement);
            cursor = abs + needle_bytes.len();
        } else {
            out.push_str(&haystack[cursor..]);
            break;
        }
    }
    out
}

/// Matches `03-SCHEDULER-AND-AI-RULES.md` §3 Rebalance Request contract.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RebalanceMeeting {
    pub start: String,
    pub end: String,
    pub title: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RebalanceDisplacedBlock {
    pub id: String,
    #[serde(rename = "type")]
    pub block_type: String,
    pub duration_min: i64,
    pub tolerance_min: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RebalanceFreeSlot {
    pub start: String,
    pub end: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RebalanceRequest {
    pub workday_end: String,
    pub now: String,
    pub new_meeting: RebalanceMeeting,
    pub displaced_blocks: Vec<RebalanceDisplacedBlock>,
    pub free_slots: Vec<RebalanceFreeSlot>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RebalanceUpdate {
    pub id: String,
    pub new_start: String,
    pub new_end: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct RebalanceResponse {
    pub decision: String,
    pub updates: Vec<RebalanceUpdate>,
    pub rationale: String,
}

fn intervals_overlap(a_start: i64, a_end: i64, b_start: i64, b_end: i64) -> bool {
    a_start < b_end && b_start < a_end
}

/// Validates a Local AI rebalance decision strictly against busy meetings, workday bounds,
/// tolerance windows, durations, and known displaced block IDs.
pub fn validate_rebalance_decision(
    request: &RebalanceRequest,
    response: &RebalanceResponse,
    busy_intervals: &[(i64, i64)],
    workday_start_min: i64,
    workday_end_min: i64,
    original_starts: &BTreeMap<String, i64>,
) -> Result<(), DomainError> {
    if response.decision != "shift_block" && response.decision != "keep" {
        return Err(DomainError::InvalidAiDecision(format!(
            "unsupported decision '{}'",
            response.decision
        )));
    }
    if response.decision == "keep" {
        if !response.updates.is_empty() {
            return Err(DomainError::InvalidAiDecision(
                "'keep' decision must have empty updates".to_string(),
            ));
        }
        return Ok(());
    }
    if response.updates.is_empty() {
        return Err(DomainError::InvalidAiDecision(
            "'shift_block' decision requires at least one update".to_string(),
        ));
    }

    let known: BTreeMap<&str, &RebalanceDisplacedBlock> = request
        .displaced_blocks
        .iter()
        .map(|b| (b.id.as_str(), b))
        .collect();

    let mut seen_ids = BTreeSet::new();
    let mut placed: Vec<(i64, i64)> = Vec::with_capacity(response.updates.len());

    for upd in &response.updates {
        let Some(block) = known.get(upd.id.as_str()) else {
            return Err(DomainError::InvalidAiDecision(format!(
                "unknown block id '{}'",
                upd.id
            )));
        };
        if !seen_ids.insert(upd.id.as_str()) {
            return Err(DomainError::InvalidAiDecision(format!(
                "duplicate update for block id '{}'",
                upd.id
            )));
        }

        let new_start = parse_hh_mm("new_start", &upd.new_start).map_err(|_| {
            DomainError::InvalidAiDecision(format!("invalid start '{}'", upd.new_start))
        })?;
        let new_end = parse_hh_mm("new_end", &upd.new_end).map_err(|_| {
            DomainError::InvalidAiDecision(format!("invalid end '{}'", upd.new_end))
        })?;

        if new_end <= new_start {
            return Err(DomainError::InvalidAiDecision(format!(
                "block '{}' end must be after start",
                upd.id
            )));
        }
        if new_end - new_start != block.duration_min {
            return Err(DomainError::InvalidAiDecision(format!(
                "block '{}' duration changed (expected {}m, got {}m)",
                upd.id,
                block.duration_min,
                new_end - new_start
            )));
        }
        if new_start < workday_start_min || new_end > workday_end_min {
            return Err(DomainError::InvalidAiDecision(format!(
                "block '{}' shifted outside workday bounds",
                upd.id
            )));
        }
        if let Some(&orig_start) = original_starts.get(&upd.id) {
            if (new_start - orig_start).abs() > block.tolerance_min {
                return Err(DomainError::InvalidAiDecision(format!(
                    "block '{}' shift exceeds ±{}m tolerance",
                    upd.id, block.tolerance_min
                )));
            }
        }
        if busy_intervals
            .iter()
            .any(|&(bs, be)| intervals_overlap(new_start, new_end, bs, be))
        {
            return Err(DomainError::InvalidAiDecision(format!(
                "block '{}' overlaps a busy meeting",
                upd.id
            )));
        }
        if placed
            .iter()
            .any(|&(ps, pe)| intervals_overlap(new_start, new_end, ps, pe))
        {
            return Err(DomainError::InvalidAiDecision(format!(
                "block '{}' overlaps another shifted block",
                upd.id
            )));
        }
        placed.push((new_start, new_end));
    }

    Ok(())
}

/// Validates a skill Markdown file against the `/skill-creator` contract (`03-SCHEDULER-AND-AI-RULES.md` §4).
pub fn validate_skill_markdown(md: &str) -> Result<(), DomainError> {
    let line_count = md.lines().count();
    if line_count >= 200 {
        return Err(DomainError::InvalidSkillMarkdown(format!(
            "skill exceeds 200-line limit ({line_count} lines)"
        )));
    }

    let trimmed = md.trim_start();
    if !trimmed.starts_with("---\n") && !trimmed.starts_with("---\r\n") {
        return Err(DomainError::InvalidSkillMarkdown(
            "missing YAML frontmatter opening '---'".to_string(),
        ));
    }

    let after_open = if let Some(rest) = trimmed.strip_prefix("---\r\n") {
        rest
    } else {
        trimmed.strip_prefix("---\n").unwrap_or(trimmed)
    };

    let close_pos = after_open.find("\n---").ok_or_else(|| {
        DomainError::InvalidSkillMarkdown("missing YAML frontmatter closing '---'".to_string())
    })?;

    let frontmatter = &after_open[..close_pos];
    let body = &after_open[close_pos + 4..];

    let mut name: Option<&str> = None;
    let mut description: Option<&str> = None;
    for line in frontmatter.lines() {
        let l = line.trim();
        if let Some(val) = l.strip_prefix("name:") {
            name = Some(val.trim().trim_matches('"').trim_matches('\''));
        } else if let Some(val) = l.strip_prefix("description:") {
            description = Some(val.trim().trim_matches('"').trim_matches('\''));
        }
    }

    if name.map(|n| n.is_empty()).unwrap_or(true) {
        return Err(DomainError::InvalidSkillMarkdown(
            "frontmatter 'name' is required".to_string(),
        ));
    }
    let desc = description.ok_or_else(|| {
        DomainError::InvalidSkillMarkdown("frontmatter 'description' is required".to_string())
    })?;
    if desc.is_empty() || desc.chars().count() >= 200 {
        return Err(DomainError::InvalidSkillMarkdown(format!(
            "frontmatter 'description' must be 1..199 chars (got {})",
            desc.chars().count()
        )));
    }
    if !desc.to_ascii_lowercase().contains("do not use for") {
        return Err(DomainError::InvalidSkillMarkdown(
            "frontmatter 'description' must declare negative boundary ('Do NOT use for...')"
                .to_string(),
        ));
    }

    let body_lower = body.to_ascii_lowercase();
    if !body_lower.contains("<untrusted_input>") || !body_lower.contains("</untrusted_input>") {
        return Err(DomainError::InvalidSkillMarkdown(
            "skill body must specify <untrusted_input>...</untrusted_input> sandboxing".to_string(),
        ));
    }
    if !body_lower.contains("not provided") {
        return Err(DomainError::InvalidSkillMarkdown(
            "skill body must include 'not provided' anti-hallucination rule".to_string(),
        ));
    }
    if !body_lower.contains("locale") {
        return Err(DomainError::InvalidSkillMarkdown(
            "skill body must specify active locale directive".to_string(),
        ));
    }

    Ok(())
}
