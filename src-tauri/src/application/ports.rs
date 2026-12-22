use std::future::Future;
use std::pin::Pin;

use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::application::error::AppError;
use crate::domain::{
    CalendarSlotStatus, DemandUrgency, Holiday, PipelineStatus, RsvpStatus, TaskProviderKind,
    TaskStatus, TaskType,
};

pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// Authoritative clock abstraction supporting deterministic fake clocks in tests.
pub trait ClockPort: Send + Sync {
    fn now_utc(&self) -> DateTime<Utc>;
    fn local_wall_now(&self) -> DateTime<Utc> {
        self.now_utc()
    }
    fn monotonic_secs(&self) -> u64;
    fn today_date(&self) -> String {
        self.local_wall_now().format("%Y-%m-%d").to_string()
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

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct FetchedDemand {
    pub external_id: String,
    pub channel_id: Option<String>,
    pub thread_ts: Option<String>,
    pub requester: String,
    pub channel_label: Option<String>,
    pub raw_preview: String,
    pub urgency_flag: DemandUrgency,
    pub received_at: DateTime<Utc>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct FetchedTask {
    pub provider: TaskProviderKind,
    pub external_id: String,
    pub task_type: TaskType,
    pub title: String,
    pub url: String,
    pub pipeline_status: Option<PipelineStatus>,
    pub priority: Option<String>,
    pub due_at: Option<String>,
    pub status: TaskStatus,
}

/// Messaging connector port (Slack in v0.3.0).
pub trait MessagingProvider: Send + Sync {
    fn poll_demands<'a>(
        &'a self,
        _account_id: &'a str,
        _since_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<FetchedDemand>, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }

    fn send_reply<'a>(
        &'a self,
        _account_id: &'a str,
        _channel_id: &'a str,
        _thread_ts: Option<&'a str>,
        _text: &'a str,
    ) -> BoxFuture<'a, Result<Option<String>, AppError>> {
        Box::pin(async { Err(AppError::UnsupportedInMilestone("v0.3.0")) })
    }
}

/// Task connector port (GitLab / GitHub / ClickUp in v0.3.0).
pub trait TaskProvider: Send + Sync {
    fn fetch_assigned_tasks<'a>(
        &'a self,
        _account_id: &'a str,
        _base_url: Option<&'a str>,
    ) -> BoxFuture<'a, Result<Vec<FetchedTask>, AppError>> {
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
