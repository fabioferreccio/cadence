use std::sync::Arc;
use std::time::Duration as StdDuration;

use chrono::{DateTime, NaiveDateTime, TimeZone, Utc};
use reqwest::Client;
use serde::Deserialize;

use crate::application::error::AppError;
use crate::application::ports::{
    AuthStatus, BoxFuture, CalendarProvider, ExternalEventDraft, FetchedCalendarEvent, RsvpChoice,
    RsvpResult, SecretStore,
};
use crate::domain::{CalendarSlotStatus, RsvpStatus};
use crate::infrastructure::adapters::oauth_pkce::refresh_access_token;

pub const OUTLOOK_READONLY_SCOPE: &str = "offline_access Calendars.Read";
pub const OUTLOOK_AUTH_ENDPOINT: &str =
    "https://login.microsoftonline.com/common/oauth2/v2.0/authorize";
pub const OUTLOOK_TOKEN_ENDPOINT: &str =
    "https://login.microsoftonline.com/common/oauth2/v2.0/token";
const OUTLOOK_EVENTS_ENDPOINT: &str = "https://graph.microsoft.com/v1.0/me/calendarView";

#[derive(Debug, Deserialize)]
struct GraphCalendarResponse {
    #[serde(default)]
    value: Vec<GraphEventItem>,
}

#[derive(Debug, Deserialize)]
struct GraphEventItem {
    id: String,
    #[serde(default)]
    subject: String,
    #[serde(rename = "showAs", default)]
    show_as: String,
    #[serde(rename = "isCancelled", default)]
    is_cancelled: bool,
    start: GraphDateTime,
    end: GraphDateTime,
}

#[derive(Debug, Deserialize)]
struct GraphDateTime {
    #[serde(rename = "dateTime")]
    date_time: String,
}

fn parse_graph_dt(value: &str) -> Option<DateTime<Utc>> {
    if let Ok(dt) = DateTime::parse_from_rfc3339(value) {
        return Some(dt.with_timezone(&Utc));
    }
    let trimmed = value.split('.').next().unwrap_or(value);
    if let Ok(ndt) = NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%dT%H:%M:%S") {
        return Some(Utc.from_utc_datetime(&ndt));
    }
    None
}

/// Read-only Microsoft Graph / Outlook calendar adapter (`Calendars.Read`).
/// Tokens live exclusively in `SecretStore`.
pub struct OutlookCalendarAdapter {
    client: Client,
    secret_store: Arc<dyn SecretStore>,
}

impl OutlookCalendarAdapter {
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

    async fn try_refresh(&self, account_id: &str) -> Result<String, AppError> {
        let client_id = self
            .secret_store
            .get_secret(&format!("oauth:{account_id}:client_id"))?
            .ok_or_else(|| AppError::AuthExpired(account_id.to_string()))?;
        let refresh = self
            .secret_store
            .get_secret(&format!("oauth:{account_id}:refresh_token"))?
            .ok_or_else(|| AppError::AuthExpired(account_id.to_string()))?;
        let tokens =
            refresh_access_token(&self.client, OUTLOOK_TOKEN_ENDPOINT, &client_id, &refresh)
                .await?;
        self.secret_store.set_secret(
            &format!("oauth:{account_id}:access_token"),
            &tokens.access_token,
        )?;
        if let Some(new_rt) = tokens.refresh_token {
            self.secret_store
                .set_secret(&format!("oauth:{account_id}:refresh_token"), &new_rt)?;
        }
        Ok(tokens.access_token)
    }

    async fn fetch_with_token(
        &self,
        token: &str,
        start_utc: DateTime<Utc>,
        end_utc: DateTime<Utc>,
    ) -> Result<reqwest::Response, AppError> {
        self.client
            .get(OUTLOOK_EVENTS_ENDPOINT)
            .bearer_auth(token)
            .header("Prefer", "outlook.timezone=\"UTC\"")
            .query(&[
                ("startDateTime", &start_utc.to_rfc3339()),
                ("endDateTime", &end_utc.to_rfc3339()),
            ])
            .send()
            .await
            .map_err(|e| AppError::Provider(format!("Outlook Calendar fetch failed: {e}")))
    }
}

impl CalendarProvider for OutlookCalendarAdapter {
    fn authenticate<'a>(
        &'a self,
        account_id: &'a str,
    ) -> BoxFuture<'a, Result<AuthStatus, AppError>> {
        Box::pin(async move {
            let token = self
                .secret_store
                .get_secret(&format!("oauth:{account_id}:access_token"))?;
            if token.is_some() {
                Ok(AuthStatus::Connected)
            } else {
                Ok(AuthStatus::Expired)
            }
        })
    }

    fn fetch_events<'a>(
        &'a self,
        account_id: &'a str,
        _base_url: Option<&'a str>,
        start_utc: DateTime<Utc>,
        end_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<FetchedCalendarEvent>, AppError>> {
        Box::pin(async move {
            let mut token = self
                .secret_store
                .get_secret(&format!("oauth:{account_id}:access_token"))?
                .ok_or_else(|| AppError::AuthExpired(account_id.to_string()))?;

            let mut resp = self.fetch_with_token(&token, start_utc, end_utc).await?;
            if resp.status().as_u16() == 401 {
                token = self.try_refresh(account_id).await?;
                resp = self.fetch_with_token(&token, start_utc, end_utc).await?;
            }

            if resp.status().as_u16() == 401 || resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "Outlook Calendar returned HTTP {}",
                    resp.status()
                )));
            }

            let parsed: GraphCalendarResponse = resp
                .json()
                .await
                .map_err(|e| AppError::Provider(format!("invalid Outlook payload: {e}")))?;

            let mut out = Vec::new();
            for item in parsed.value {
                if item.is_cancelled {
                    continue;
                }
                let (Some(s), Some(e)) = (
                    parse_graph_dt(&item.start.date_time),
                    parse_graph_dt(&item.end.date_time),
                ) else {
                    continue;
                };
                if e <= s {
                    continue;
                }
                let status = match item.show_as.to_ascii_lowercase().as_str() {
                    "free" => CalendarSlotStatus::Free,
                    "tentative" => CalendarSlotStatus::Tentative,
                    _ => CalendarSlotStatus::Busy,
                };
                out.push(FetchedCalendarEvent {
                    external_id: item.id,
                    title: if item.subject.trim().is_empty() {
                        "Untitled Event".to_string()
                    } else {
                        item.subject.trim().to_string()
                    },
                    start_at: s,
                    end_at: e,
                    status,
                    rsvp_status: RsvpStatus::Accepted,
                });
            }
            Ok(out)
        })
    }

    fn create_event<'a>(
        &'a self,
        account_id: &'a str,
        draft: &'a ExternalEventDraft,
    ) -> BoxFuture<'a, Result<FetchedCalendarEvent, AppError>> {
        Box::pin(async move {
            let mut token = self
                .secret_store
                .get_secret(&format!("oauth:{account_id}:access_token"))?
                .ok_or_else(|| AppError::AuthExpired(account_id.to_string()))?;

            let url = "https://graph.microsoft.com/v1.0/me/events";
            let body = serde_json::json!({
                "subject": draft.title,
                "start": {
                    "dateTime": draft.start_at.format("%Y-%m-%dT%H:%M:%S").to_string(),
                    "timeZone": "UTC"
                },
                "end": {
                    "dateTime": draft.end_at.format("%Y-%m-%dT%H:%M:%S").to_string(),
                    "timeZone": "UTC"
                }
            });

            let mut resp = self
                .client
                .post(url)
                .bearer_auth(&token)
                .json(&body)
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("Outlook create_event failed: {e}")))?;

            if resp.status().as_u16() == 401 {
                token = self.try_refresh(account_id).await?;
                resp = self
                    .client
                    .post(url)
                    .bearer_auth(&token)
                    .json(&body)
                    .send()
                    .await
                    .map_err(|e| AppError::Provider(format!("Outlook create_event failed: {e}")))?;
            }

            if resp.status().as_u16() == 401 || resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "Outlook create_event returned HTTP {}",
                    resp.status()
                )));
            }

            let created: GraphEventItem = resp.json().await.map_err(|e| {
                AppError::Provider(format!("invalid Outlook create_event payload: {e}"))
            })?;

            Ok(FetchedCalendarEvent {
                external_id: created.id,
                title: if created.subject.trim().is_empty() {
                    draft.title.clone()
                } else {
                    created.subject.trim().to_string()
                },
                start_at: parse_graph_dt(&created.start.date_time).unwrap_or(draft.start_at),
                end_at: parse_graph_dt(&created.end.date_time).unwrap_or(draft.end_at),
                status: CalendarSlotStatus::Busy,
                rsvp_status: RsvpStatus::Accepted,
            })
        })
    }

    fn respond_to_event<'a>(
        &'a self,
        account_id: &'a str,
        external_id: &'a str,
        rsvp: RsvpChoice,
        notify_organizer: bool,
    ) -> BoxFuture<'a, Result<RsvpResult, AppError>> {
        Box::pin(async move {
            let mut token = self
                .secret_store
                .get_secret(&format!("oauth:{account_id}:access_token"))?
                .ok_or_else(|| AppError::AuthExpired(account_id.to_string()))?;

            let (action, domain_status) = match rsvp {
                RsvpChoice::Accepted => ("accept", RsvpStatus::Accepted),
                RsvpChoice::Declined => ("decline", RsvpStatus::Declined),
                RsvpChoice::Tentative => ("tentativelyAccept", RsvpStatus::Tentative),
            };
            let url = format!("https://graph.microsoft.com/v1.0/me/events/{external_id}/{action}");
            let body = serde_json::json!({
                "sendResponse": notify_organizer
            });

            let mut resp = self
                .client
                .post(&url)
                .bearer_auth(&token)
                .json(&body)
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("Outlook RSVP failed: {e}")))?;

            if resp.status().as_u16() == 401 {
                token = self.try_refresh(account_id).await?;
                resp = self
                    .client
                    .post(&url)
                    .bearer_auth(&token)
                    .json(&body)
                    .send()
                    .await
                    .map_err(|e| AppError::Provider(format!("Outlook RSVP failed: {e}")))?;
            }

            if resp.status().as_u16() == 401 || resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "Outlook RSVP returned HTTP {}",
                    resp.status()
                )));
            }

            Ok(RsvpResult {
                external_id: external_id.to_string(),
                rsvp_status: domain_status,
            })
        })
    }
}
