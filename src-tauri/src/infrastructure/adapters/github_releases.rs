use std::time::Duration;

use serde::Deserialize;

use crate::application::dto::UpdateCheckResultDto;
use crate::domain::is_newer_version;

const GITHUB_LATEST_RELEASE_URL: &str =
    "https://api.github.com/repos/fabioferreccio/cadence/releases/latest";
const UPDATE_CHECK_TIMEOUT: Duration = Duration::from_secs(10);
const MAX_RELEASE_NOTES_CHARS: usize = 400;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParsedRelease {
    pub tag_name: String,
    pub html_url: String,
    pub body: Option<String>,
}

#[derive(Debug, Deserialize)]
struct GitHubReleaseWire {
    tag_name: Option<String>,
    html_url: Option<String>,
    body: Option<String>,
}

fn truncate_notes(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    let count = trimmed.chars().count();
    if count <= MAX_RELEASE_NOTES_CHARS {
        Some(trimmed.to_string())
    } else {
        let truncated: String = trimmed.chars().take(MAX_RELEASE_NOTES_CHARS).collect();
        Some(format!("{}…", truncated.trim_end()))
    }
}

pub fn parse_github_latest_release(body: &str) -> Result<ParsedRelease, String> {
    let wire: GitHubReleaseWire =
        serde_json::from_str(body).map_err(|e| format!("invalid release json: {e}"))?;
    let tag_name = wire
        .tag_name
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "missing tag_name".to_string())?;
    let html_url = wire
        .html_url
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .ok_or_else(|| "missing html_url".to_string())?;
    let notes = wire.body.as_deref().and_then(truncate_notes);

    Ok(ParsedRelease {
        tag_name,
        html_url,
        body: notes,
    })
}

fn unavailable_result(current_version: &str) -> UpdateCheckResultDto {
    UpdateCheckResultDto {
        status: "unavailable".to_string(),
        current_version: current_version.to_string(),
        latest_version: None,
        update_available: false,
        release_url: None,
        release_notes: None,
    }
}

pub async fn check_latest_release(
    current_version: &str,
    github_pat: Option<&str>,
) -> UpdateCheckResultDto {
    let client = match reqwest::Client::builder()
        .timeout(UPDATE_CHECK_TIMEOUT)
        .build()
    {
        Ok(c) => c,
        Err(_) => return unavailable_result(current_version),
    };

    let mut req = client
        .get(GITHUB_LATEST_RELEASE_URL)
        .header("User-Agent", format!("Cadence/{current_version}"))
        .header("Accept", "application/vnd.github+json");

    if let Some(pat) = github_pat.map(str::trim).filter(|s| !s.is_empty()) {
        req = req.header("Authorization", format!("Bearer {pat}"));
    }

    let resp = match req.send().await {
        Ok(r) => r,
        Err(_) => return unavailable_result(current_version),
    };

    if !resp.status().is_success() {
        return unavailable_result(current_version);
    }

    let body = match resp.text().await {
        Ok(b) => b,
        Err(_) => return unavailable_result(current_version),
    };

    let parsed = match parse_github_latest_release(&body) {
        Ok(p) => p,
        Err(_) => return unavailable_result(current_version),
    };

    let update_available = is_newer_version(current_version, &parsed.tag_name);
    let latest_version = parsed.tag_name.trim_start_matches(['v', 'V']).to_string();

    UpdateCheckResultDto {
        status: if update_available {
            "update_available".to_string()
        } else {
            "up_to_date".to_string()
        },
        current_version: current_version.to_string(),
        latest_version: Some(latest_version),
        update_available,
        release_url: Some(parsed.html_url),
        release_notes: parsed.body,
    }
}

#[cfg(test)]
mod tests {
    use super::parse_github_latest_release;

    #[test]
    fn parse_github_latest_release_extracts_fields_and_truncates_notes() {
        // Arrange
        let long_body = "x".repeat(500);
        let json = format!(
            r#"{{"tag_name":"v0.4.0","html_url":"https://github.com/fabioferreccio/cadence/releases/tag/v0.4.0","body":"{long_body}"}}"#
        );

        // Act
        let parsed = parse_github_latest_release(&json).expect("valid release json");
        let missing = parse_github_latest_release(r#"{"html_url":"https://example.com"}"#);

        // Assert
        assert_eq!(parsed.tag_name, "v0.4.0");
        assert_eq!(
            parsed.html_url,
            "https://github.com/fabioferreccio/cadence/releases/tag/v0.4.0"
        );
        let notes = parsed.body.expect("truncated notes");
        assert!(notes.ends_with('…'));
        assert!(notes.chars().count() <= 401);
        assert!(missing.is_err());
    }
}
