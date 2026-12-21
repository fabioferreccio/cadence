use std::sync::Arc;
use std::time::Duration as StdDuration;

use chrono::{DateTime, TimeZone, Utc};
use reqwest::Client;
use serde::Deserialize;
use serde_json::json;

use crate::application::error::AppError;
use crate::application::ports::{BoxFuture, FetchedDemand, MessagingProvider, SecretStore};
use crate::domain::DemandUrgency;

const SLACK_API_BASE: &str = "https://slack.com/api";

#[derive(Debug, Deserialize)]
struct SlackConversationsResponse {
    ok: bool,
    #[serde(default)]
    error: Option<String>,
    #[serde(default)]
    channels: Vec<SlackChannelItem>,
}

#[derive(Debug, Deserialize)]
struct SlackChannelItem {
    id: String,
    #[serde(default)]
    name: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SlackHistoryResponse {
    ok: bool,
    #[serde(default)]
    error: Option<String>,
    #[serde(default)]
    messages: Vec<SlackMessageItem>,
}

#[derive(Debug, Deserialize)]
struct SlackMessageItem {
    ts: String,
    #[serde(default)]
    thread_ts: Option<String>,
    #[serde(default)]
    user: Option<String>,
    #[serde(default)]
    username: Option<String>,
    #[serde(default)]
    text: String,
    #[serde(default)]
    subtype: Option<String>,
}

#[derive(Debug, Deserialize)]
struct SlackPostResponse {
    ok: bool,
    #[serde(default)]
    error: Option<String>,
    #[serde(default)]
    ts: Option<String>,
}

fn parse_slack_ts(ts: &str) -> DateTime<Utc> {
    let secs = ts
        .split('.')
        .next()
        .and_then(|s| s.parse::<i64>().ok())
        .unwrap_or(0);
    Utc.timestamp_opt(secs, 0).single().unwrap_or_else(Utc::now)
}

fn detect_urgency(text: &str) -> DemandUrgency {
    let lower = text.to_ascii_lowercase();
    if lower.contains("urgent")
        || lower.contains("asap")
        || lower.contains("prod down")
        || lower.contains("incident")
        || lower.contains("sev1")
        || lower.contains("urgente")
    {
        DemandUrgency::UrgentSuggested
    } else {
        DemandUrgency::Normal
    }
}

/// Pure JSON parser for Slack `conversations.history` responses.
pub fn parse_slack_messages_json(
    channel_id: &str,
    channel_label: Option<&str>,
    body: &str,
) -> Result<Vec<FetchedDemand>, AppError> {
    let parsed: SlackHistoryResponse = serde_json::from_str(body)
        .map_err(|e| AppError::Provider(format!("invalid Slack history JSON: {e}")))?;
    if !parsed.ok {
        return Err(AppError::Provider(format!(
            "Slack API error: {}",
            parsed.error.unwrap_or_else(|| "unknown_error".to_string())
        )));
    }

    let mut out = Vec::new();
    for msg in parsed.messages {
        if msg.subtype.as_deref() == Some("bot_message") || msg.text.trim().is_empty() {
            continue;
        }
        let requester = msg
            .username
            .or(msg.user)
            .unwrap_or_else(|| "slack-user".to_string());
        let preview: String = msg.text.trim().chars().take(280).collect();
        let urgency = detect_urgency(&preview);
        out.push(FetchedDemand {
            external_id: format!("{channel_id}:{}", msg.ts),
            channel_id: Some(channel_id.to_string()),
            thread_ts: Some(msg.thread_ts.unwrap_or_else(|| msg.ts.clone())),
            requester,
            channel_label: channel_label.map(|s| s.to_string()),
            raw_preview: preview,
            urgency_flag: urgency,
            received_at: parse_slack_ts(&msg.ts),
        });
    }
    Ok(out)
}

/// Pure JSON parser for Slack `chat.postMessage` responses.
pub fn parse_slack_post_response_json(body: &str) -> Result<Option<String>, AppError> {
    let parsed: SlackPostResponse = serde_json::from_str(body)
        .map_err(|e| AppError::Provider(format!("invalid Slack postMessage JSON: {e}")))?;
    if !parsed.ok {
        return Err(AppError::Provider(format!(
            "Slack postMessage error: {}",
            parsed.error.unwrap_or_else(|| "unknown_error".to_string())
        )));
    }
    Ok(parsed.ts)
}

/// Slack Web API adapter. PAT/OAuth token lives exclusively in `SecretStore` under `pat:{account_id}:token`.
pub struct SlackAdapter {
    client: Client,
    secret_store: Arc<dyn SecretStore>,
}

impl SlackAdapter {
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

    fn get_token(&self, account_id: &str) -> Result<String, AppError> {
        self.secret_store
            .get_secret(&format!("pat:{account_id}:token"))?
            .ok_or_else(|| AppError::AuthExpired(account_id.to_string()))
    }
}

impl MessagingProvider for SlackAdapter {
    fn poll_demands<'a>(
        &'a self,
        account_id: &'a str,
        since_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<FetchedDemand>, AppError>> {
        Box::pin(async move {
            let token = self.get_token(account_id)?;
            let conv_resp = self
                .client
                .get(format!("{SLACK_API_BASE}/users.conversations"))
                .bearer_auth(&token)
                .query(&[
                    ("types", "im,mpim,public_channel,private_channel"),
                    ("limit", "10"),
                ])
                .send()
                .await
                .map_err(|e| {
                    AppError::Provider(format!("Slack conversations fetch failed: {e}"))
                })?;

            if conv_resp.status().as_u16() == 401 || conv_resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !conv_resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "Slack conversations returned HTTP {}",
                    conv_resp.status()
                )));
            }

            let conv_body = conv_resp
                .text()
                .await
                .map_err(|e| AppError::Provider(format!("Slack conversations read failed: {e}")))?;
            let convs: SlackConversationsResponse =
                serde_json::from_str(&conv_body).map_err(|e| {
                    AppError::Provider(format!("invalid Slack conversations JSON: {e}"))
                })?;
            if !convs.ok {
                return Err(AppError::Provider(format!(
                    "Slack API error: {}",
                    convs.error.unwrap_or_else(|| "unknown_error".to_string())
                )));
            }

            let oldest = since_utc.timestamp().to_string();
            let mut all_demands = Vec::new();
            for ch in convs.channels {
                let hist_resp = self
                    .client
                    .get(format!("{SLACK_API_BASE}/conversations.history"))
                    .bearer_auth(&token)
                    .query(&[
                        ("channel", ch.id.as_str()),
                        ("oldest", oldest.as_str()),
                        ("limit", "25"),
                    ])
                    .send()
                    .await
                    .map_err(|e| AppError::Provider(format!("Slack history fetch failed: {e}")))?;
                if !hist_resp.status().is_success() {
                    continue;
                }
                let hist_body = hist_resp
                    .text()
                    .await
                    .map_err(|e| AppError::Provider(format!("Slack history read failed: {e}")))?;
                let label = ch.name.as_deref().map(|n| format!("#{n}"));
                if let Ok(mut items) =
                    parse_slack_messages_json(&ch.id, label.as_deref(), &hist_body)
                {
                    all_demands.append(&mut items);
                }
            }

            Ok(all_demands)
        })
    }

    fn send_reply<'a>(
        &'a self,
        account_id: &'a str,
        channel_id: &'a str,
        thread_ts: Option<&'a str>,
        text: &'a str,
    ) -> BoxFuture<'a, Result<Option<String>, AppError>> {
        Box::pin(async move {
            let token = self.get_token(account_id)?;
            let mut payload = json!({
                "channel": channel_id,
                "text": text,
            });
            if let Some(ts) = thread_ts {
                if !ts.trim().is_empty() {
                    payload["thread_ts"] = json!(ts);
                }
            }
            let resp = self
                .client
                .post(format!("{SLACK_API_BASE}/chat.postMessage"))
                .bearer_auth(&token)
                .json(&payload)
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("Slack postMessage failed: {e}")))?;

            if resp.status().as_u16() == 401 || resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "Slack postMessage returned HTTP {}",
                    resp.status()
                )));
            }
            let body = resp
                .text()
                .await
                .map_err(|e| AppError::Provider(format!("Slack postMessage read failed: {e}")))?;
            parse_slack_post_response_json(&body)
        })
    }
}
