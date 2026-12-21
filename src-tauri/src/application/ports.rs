use std::future::Future;
use std::pin::Pin;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::application::error::AppError;
use crate::domain::{CalendarSlotStatus, Holiday, RsvpStatus};

pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Authoritative clock abstraction supporting deterministic fake clocks in tests.
pub trait ClockPort: Send + Sync {
    fn now_utc(&self) -> DateTime<Utc>;
    fn monotonic_secs(&self) -> u64;
    fn today_date(&self) -> String {
        self.now_utc().format("%Y-%m-%d").to_string()
    }
}

/// OS Keychain abstraction: OAuth tokens and PATs live exclusively behind this port.
pub trait SecretStore: Send + Sync {
    fn get_secret(&self, key: &str) -> Result<Option<String>, AppError>;
    fn set_secret(&self, key: &str, value: &str) -> Result<(), AppError>;
    fn delete_secret(&self, key: &str) -> Result<(), AppError>;
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum AuthStatus {
    Connected,
    Expired,
    Error(String),
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct FetchedCalendarEvent {
    pub external_id: String,
    pub title: String,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
    pub status: CalendarSlotStatus,
    pub rsvp_status: RsvpStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ExternalEventDraft {
    pub title: String,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum RsvpChoice {
    Accepted,
    Declined,
    Tentative,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RsvpResult {
    pub external_id: String,
    pub rsvp_status: RsvpStatus,
}

/// External calendar provider port. v0.1.0 is read-only; write methods stubbed for v0.3.0.
pub trait CalendarProvider: Send + Sync {
    fn authenticate<'a>(
        &'a self,
        account_id: &'a str,
    ) -> BoxFuture<'a, Result<AuthStatus, AppError>>;

    fn fetch_events<'a>(
        &'a self,
        account_id: &'a str,
        base_url: Option<&'a str>,
        start_utc: DateTime<Utc>,
        end_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<FetchedCalendarEvent>, AppError>>;

    fn create_event<'a>(
        &'a self,
        _account_id: &'a str,
        _draft: &'a ExternalEventDraft,
    ) -> BoxFuture<'a, Result<FetchedCalendarEvent, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }

    fn respond_to_event<'a>(
        &'a self,
        _account_id: &'a str,
        _external_id: &'a str,
        _rsvp: RsvpChoice,
        _notify_organizer: bool,
    ) -> BoxFuture<'a, Result<RsvpResult, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }
}

/// Stub trait for v0.3.0 Slack/Teams/Discord/Email messaging connectors.
pub trait MessagingProvider: Send + Sync {
    fn poll_demands<'a>(
        &'a self,
        _account_id: &'a str,
        _since_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<serde_json::Value>, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }

    fn fetch_thread_context<'a>(
        &'a self,
        _account_id: &'a str,
        _thread_id: &'a str,
    ) -> BoxFuture<'a, Result<Vec<serde_json::Value>, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }

    fn send_reply<'a>(
        &'a self,
        _account_id: &'a str,
        _channel_id: &'a str,
        _thread_ts: &'a str,
        _text: &'a str,
    ) -> BoxFuture<'a, Result<(), AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }
}

/// Stub trait for v0.3.0 GitLab/GitHub/ClickUp task connectors.
pub trait TaskProvider: Send + Sync {
    fn fetch_assigned_tasks<'a>(
        &'a self,
        _account_id: &'a str,
    ) -> BoxFuture<'a, Result<Vec<serde_json::Value>, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }

    fn get_task_details<'a>(
        &'a self,
        _account_id: &'a str,
        _external_id: &'a str,
    ) -> BoxFuture<'a, Result<serde_json::Value, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }
}

/// Stub trait for v0.2.0 Local AI (Ollama / OpenAI-compatible) decision engine.
pub trait LocalAIProvider: Send + Sync {
    fn health_check<'a>(&'a self) -> BoxFuture<'a, bool> {
        Box::pin(async { false })
    }

    fn decide<'a>(
        &'a self,
        _task_type: &'a str,
        _context_json: &'a serde_json::Value,
    ) -> BoxFuture<'a, Result<serde_json::Value, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.2.0")) })
    }
}

/// Public holiday sync port (BrasilAPI for BR, Nager.Date otherwise).
pub trait HolidayProvider: Send + Sync {
    fn fetch_holidays<'a>(
        &'a self,
        year: i32,
        country_code: &'a str,
    ) -> BoxFuture<'a, Result<Vec<Holiday>, AppError>>;
}
