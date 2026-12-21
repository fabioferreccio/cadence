use std::sync::Arc;
use std::time::Duration as StdDuration;

use chrono::{DateTime, Utc};
use reqwest::Client;
use serde::Deserialize;

use crate::application::error::AppError;
use crate::application::ports::{
    AuthStatus, BoxFuture, CalendarProvider, ExternalEventDraft, FetchedCalendarEvent, RsvpChoice,
    RsvpResult, SecretStore,
};
use crate::domain::{CalendarSlotStatus, RsvpStatus};
use crate::infrastructure::adapters::oauth_pkce::refresh_access_token;

pub const GOOGLE_CALENDAR_READONLY_SCOPE: &str =
    "https://www.googleapis.com/auth/calendar.readonly";
pub const GOOGLE_AUTH_ENDPOINT: &str = "https://accounts.google.com/o/oauth2/v2/auth";
pub const GOOGLE_TOKEN_ENDPOINT: &str = "https://oauth2.googleapis.com/token";
const GOOGLE_EVENTS_ENDPOINT: &str =
    "https://www.googleapis.com/calendar/v3/calendars/primary/events";

#[derive(Debug, Deserialize)]
struct GoogleEventsResponse {
    #[serde(default)]
    items: Vec<GoogleEventItem>,
}

#[derive(Debug, Deserialize)]
struct GoogleEventItem {
    id: String,
    #[serde(default)]
    summary: String,
    #[serde(default)]
    status: String,
    #[serde(default)]
    transparency: String,
    start: GoogleEventDateTime,
    end: GoogleEventDateTime,
}

#[derive(Debug, Deserialize)]
struct GoogleEventDateTime {
    #[serde(rename = "dateTime")]
    date_time: Option<String>,
    date: Option<String>,
}

fn parse_google_dt(dt: &GoogleEventDateTime) -> Option<DateTime<Utc>> {
    if let Some(ref s) = dt.date_time {
        return DateTime::parse_from_rfc3339(s)
            .ok()
            .map(|d| d.with_timezone(&Utc));
    }
    if let Some(ref d) = dt.date {
        let nd = chrono::NaiveDate::parse_from_str(d, "%Y-%m-%d").ok()?;
        return Some(chrono::Utc.from_utc_datetime(&nd.and_time(chrono::NaiveTime::MIN)));
    }
    None
}

use chrono::TimeZone;

/// Read-only Google Calendar adapter (`calendar.readonly`). Tokens live exclusively in `SecretStore`.
pub struct GoogleCalendarAdapter {
    client: Client,
    secret_store: Arc<dyn SecretStore>,
}

impl GoogleCalendarAdapter {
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
            refresh_access_token(&self.client, GOOGLE_TOKEN_ENDPOINT, &client_id, &refresh).await?;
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
            .get(GOOGLE_EVENTS_ENDPOINT)
            .bearer_auth(token)
            .query(&[
                ("singleEvents", "true"),
                ("orderBy", "startTime"),
                ("timeMin", &start_utc.to_rfc3339()),
                ("timeMax", &end_utc.to_rfc3339()),
            ])
            .send()
            .await
            .map_err(|e| AppError::Provider(format!("Google Calendar fetch failed: {e}")))
    }
}

impl CalendarProvider for GoogleCalendarAdapter {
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
                    "Google Calendar returned HTTP {}",
                    resp.status()
                )));
            }

            let parsed: GoogleEventsResponse = resp
                .json()
                .await
                .map_err(|e| AppError::Provider(format!("invalid Google Calendar payload: {e}")))?;

            let mut out = Vec::new();
            for item in parsed.items {
                if item.status.eq_ignore_ascii_case("cancelled") {
                    continue;
                }
                let (Some(s), Some(e)) = (parse_google_dt(&item.start), parse_google_dt(&item.end))
                else {
                    continue;
                };
                if e <= s {
                    continue;
                }
                let status = if item.transparency.eq_ignore_ascii_case("transparent") {
                    CalendarSlotStatus::Free
                } else if item.status.eq_ignore_ascii_case("tentative") {
                    CalendarSlotStatus::Tentative
                } else {
                    CalendarSlotStatus::Busy
                };
                out.push(FetchedCalendarEvent {
                    external_id: item.id,
                    title: if item.summary.trim().is_empty() {
                        "Untitled Event".to_string()
                    } else {
                        item.summary.trim().to_string()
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

            let body = serde_json::json!({
                "summary": draft.title,
                "start": { "dateTime": draft.start_at.to_rfc3339() },
                "end": { "dateTime": draft.end_at.to_rfc3339() },
            });

            let mut resp = self
                .client
                .post(GOOGLE_EVENTS_ENDPOINT)
                .bearer_auth(&token)
                .json(&body)
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("Google create_event failed: {e}")))?;

            if resp.status().as_u16() == 401 {
                token = self.try_refresh(account_id).await?;
                resp = self
                    .client
                    .post(GOOGLE_EVENTS_ENDPOINT)
                    .bearer_auth(&token)
                    .json(&body)
                    .send()
                    .await
                    .map_err(|e| AppError::Provider(format!("Google create_event failed: {e}")))?;
            }

            if resp.status().as_u16() == 401 || resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "Google create_event returned HTTP {}",
                    resp.status()
                )));
            }

            let created: GoogleEventItem = resp.json().await.map_err(|e| {
                AppError::Provider(format!("invalid Google create_event payload: {e}"))
            })?;

            Ok(FetchedCalendarEvent {
                external_id: created.id,
                title: if created.summary.trim().is_empty() {
                    draft.title.clone()
                } else {
                    created.summary.trim().to_string()
                },
                start_at: parse_google_dt(&created.start).unwrap_or(draft.start_at),
                end_at: parse_google_dt(&created.end).unwrap_or(draft.end_at),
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

            let (google_status, domain_status) = match rsvp {
                RsvpChoice::Accepted => ("accepted", RsvpStatus::Accepted),
                RsvpChoice::Declined => ("declined", RsvpStatus::Declined),
                RsvpChoice::Tentative => ("tentative", RsvpStatus::Tentative),
            };
            let send_updates = if notify_organizer { "all" } else { "none" };
            let url = format!("{GOOGLE_EVENTS_ENDPOINT}/{external_id}");
            let body = serde_json::json!({
                "attendees": [{ "self": true, "responseStatus": google_status }]
            });

            let mut resp = self
                .client
                .patch(&url)
                .bearer_auth(&token)
                .query(&[("sendUpdates", send_updates)])
                .json(&body)
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("Google RSVP failed: {e}")))?;

            if resp.status().as_u16() == 401 {
                token = self.try_refresh(account_id).await?;
                resp = self
                    .client
                    .patch(&url)
                    .bearer_auth(&token)
                    .query(&[("sendUpdates", send_updates)])
                    .json(&body)
                    .send()
                    .await
                    .map_err(|e| AppError::Provider(format!("Google RSVP failed: {e}")))?;
            }

            if resp.status().as_u16() == 401 || resp.status().as_u16() == 403 {
                return Err(AppError::AuthExpired(account_id.to_string()));
            }
            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "Google RSVP returned HTTP {}",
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
