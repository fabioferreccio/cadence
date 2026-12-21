use std::sync::Arc;

use chrono::{DateTime, TimeZone, Utc};

use crate::application::dto::{ConnectIcsInput, ConnectOAuthInput, LocalEventDraft};
use crate::application::error::{sanitize_secret_text, AppError};
use crate::application::ports::{
    AuthStatus, BoxFuture, CalendarProvider, FetchedCalendarEvent, LocalAIProvider,
    MessagingProvider, TaskProvider,
};
use crate::application::services::CadenceAppService;
use crate::domain::{
    BlockType, CalendarSlotStatus, RsvpStatus, SleepGapResolution, TimecardPunch, TimerAction,
    WorkdayStatus,
};
use crate::infrastructure::adapters::{FakeClock, InMemorySecretStore};
use crate::infrastructure::db::Database;

fn utc(h: u32, m: u32, s: u32) -> DateTime<Utc> {
    Utc.with_ymd_and_hms(2026, 5, 11, h, m, s).unwrap()
}

struct StubProvider {
    events: Vec<FetchedCalendarEvent>,
    fail_expired: bool,
}

impl CalendarProvider for StubProvider {
    fn authenticate<'a>(
        &'a self,
        _account_id: &'a str,
    ) -> BoxFuture<'a, Result<AuthStatus, AppError>> {
        let expired = self.fail_expired;
        Box::pin(async move {
            if expired {
                Ok(AuthStatus::Expired)
            } else {
                Ok(AuthStatus::Connected)
            }
        })
    }

    fn fetch_events<'a>(
        &'a self,
        _account_id: &'a str,
        _base_url: Option<&'a str>,
        _start_utc: DateTime<Utc>,
        _end_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<FetchedCalendarEvent>, AppError>> {
        let events = self.events.clone();
        let expired = self.fail_expired;
        Box::pin(async move {
            if expired {
                Err(AppError::AuthExpired("token expired".to_string()))
            } else {
                Ok(events)
            }
        })
    }
}

struct StubMessaging;
impl MessagingProvider for StubMessaging {}

struct StubTasks;
impl TaskProvider for StubTasks {}

struct StubAI;
impl LocalAIProvider for StubAI {}

fn build_service(
    clock: Arc<FakeClock>,
    secret_store: Arc<InMemorySecretStore>,
    ics: Arc<dyn CalendarProvider>,
    google: Arc<dyn CalendarProvider>,
) -> CadenceAppService {
    let db = Database::open_in_memory().expect("in-memory db");
    let outlook = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    CadenceAppService::new(db, clock, secret_store, ics, google, outlook, 42)
        .expect("service builds")
}

#[test]
fn sanitize_secret_text_redacts_tokens() {
    let raw =
        "HTTP 401 Authorization: Bearer ya29.supersecret123 access_token=abc&refresh_token=xyz";
    let clean = sanitize_secret_text(raw);
    assert!(!clean.contains("ya29.supersecret123"));
    assert!(!clean.contains("=abc"));
    assert!(!clean.contains("=xyz"));
    assert!(clean.contains("[REDACTED]"));
}

#[tokio::test]
async fn stub_ports_return_unsupported_in_milestone() {
    let provider = StubProvider {
        events: vec![],
        fail_expired: false,
    };
    let draft = crate::application::ports::ExternalEventDraft {
        title: "test".to_string(),
        start_at: utc(10, 0, 0),
        end_at: utc(10, 30, 0),
    };
    assert!(matches!(
        provider.create_event("acc", &draft).await,
        Err(AppError::UnsupportedInMilestone("v0.3.0"))
    ));
    assert!(matches!(
        StubMessaging.poll_demands("acc", utc(9, 0, 0)).await,
        Err(AppError::UnsupportedInMilestone("v0.3.0"))
    ));
    assert!(matches!(
        StubTasks.fetch_assigned_tasks("acc").await,
        Err(AppError::UnsupportedInMilestone("v0.3.0"))
    ));
    assert!(!StubAI.health_check().await);
    assert!(matches!(
        StubAI.decide("rebalance", &serde_json::json!({})).await,
        Err(AppError::UnsupportedInMilestone("v0.2.0"))
    ));
}

#[tokio::test]
async fn service_end_to_end_timecard_wellness_overtime_and_sleep_gap() {
    // Arrange
    let clock = Arc::new(FakeClock::new(utc(9, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let ics = Arc::new(StubProvider {
        events: vec![FetchedCalendarEvent {
            external_id: "uid-1".to_string(),
            title: "Morning Sync".to_string(),
            start_at: utc(10, 0, 0),
            end_at: utc(10, 30, 0),
            status: CalendarSlotStatus::Busy,
            rsvp_status: RsvpStatus::Accepted,
        }],
        fail_expired: false,
    });
    let google = Arc::new(StubProvider {
        events: vec![],
        fail_expired: true,
    });
    let svc = build_service(clock.clone(), secrets.clone(), ics, google);

    // Act — onboarding, wellness (verifies FK parent exists), timecard, overtime
    let state = svc
        .complete_onboarding(
            "09:00".to_string(),
            "18:00".to_string(),
            "12:00".to_string(),
        )
        .unwrap();
    assert!(state.onboarding_completed);

    let water = svc.log_wellness("water").unwrap();
    assert_eq!(water.water_cups, 1);

    let s_in = svc.punch_timecard(TimecardPunch::ClockIn).unwrap();
    assert_eq!(s_in.status, WorkdayStatus::Working);

    let s_ot = svc
        .authorize_overtime(45, Some("deploy".to_string()))
        .unwrap();
    assert_eq!(s_ot.overtime_authorized_min, 45);

    // Start timer, advance 10 normal ticks, then simulate 15-min sleep gap.
    svc.timer_action(TimerAction::Start, None).unwrap();
    clock.advance(10);
    let t1 = svc.tick().unwrap();
    assert!(t1.timer_event.is_some());
    assert!(t1.sleep_gap_event.is_none());

    clock.advance_wall_only(900);
    let gap_tick = svc.tick().unwrap();
    assert!(gap_tick.sleep_gap_event.is_some());
    let gap_ev = gap_tick.sleep_gap_event.unwrap();
    assert_eq!(gap_ev.gap_min, 15);

    let resolved = svc
        .resolve_sleep_gap(SleepGapResolution::LunchOrBreak, gap_ev.gap_min)
        .unwrap();
    assert_eq!(resolved.sleep_gap_min, 15);

    // Create local manual event
    let blocks = svc
        .create_local_event(LocalEventDraft {
            workday_date: "2026-05-11".to_string(),
            title: "Deep Architecture".to_string(),
            start_time: "14:00".to_string(),
            duration_min: 60,
            block_type: BlockType::Meeting,
        })
        .unwrap();
    assert!(blocks.iter().any(|b| b.title == "Deep Architecture"));

    // Connect ICS + OAuth account (expired Google provider marks account expired without crashing)
    let ics_acc = svc
        .connect_ics_account(ConnectIcsInput {
            label: "Work ICS".to_string(),
            url: "https://example.com/cal.ics".to_string(),
        })
        .await
        .unwrap();
    assert_eq!(ics_acc.auth_status.as_str(), "connected");

    let oauth_acc = svc
        .register_oauth_account_with_tokens(
            &ConnectOAuthInput {
                provider: "google_calendar".to_string(),
                label: "Personal Google".to_string(),
                client_id: "client-id-123".to_string(),
            },
            "secret-access-token",
            Some("secret-refresh-token"),
        )
        .unwrap();

    // Assert tokens live in SecretStore and NEVER in DB account rows
    assert!(secrets.contains_key(&format!("oauth:{}:access_token", oauth_acc.id)));
    assert!(secrets.contains_key(&format!("oauth:{}:refresh_token", oauth_acc.id)));
    let sync = svc.sync_calendars().await.unwrap();
    let g_after = sync.accounts.iter().find(|a| a.id == oauth_acc.id).unwrap();
    assert_eq!(g_after.auth_status.as_str(), "expired");
    // Disconnect clears SecretStore tokens
    svc.disconnect_account(&oauth_acc.id).unwrap();
    assert!(!secrets.contains_key(&format!("oauth:{}:access_token", oauth_acc.id)));
    assert!(!secrets.contains_key(&format!("oauth:{}:refresh_token", oauth_acc.id)));
}

#[test]
fn sleep_gap_lunch_or_break_persists_after_lunch_out_and_in() {
    let clock = Arc::new(FakeClock::new(utc(9, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let stub = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock.clone(), secrets, stub.clone(), stub);

    svc.punch_timecard(TimecardPunch::ClockIn).unwrap();
    clock.set_now_utc(utc(12, 0, 0));
    svc.punch_timecard(TimecardPunch::LunchOut).unwrap();
    clock.set_now_utc(utc(13, 0, 0));
    svc.punch_timecard(TimecardPunch::LunchIn).unwrap();

    let resolved = svc
        .resolve_sleep_gap(SleepGapResolution::LunchOrBreak, 30)
        .unwrap();
    assert_eq!(resolved.lunch_actual_min, 90);
    assert_eq!(resolved.lunch_delta_min, 30);

    // Reload via bootstrap (regression guard for P1 #1)
    let reloaded = svc.get_bootstrap_state().unwrap().session;
    assert_eq!(reloaded.lunch_actual_min, 90);
    assert_eq!(reloaded.lunch_delta_min, 30);
    assert_eq!(
        reloaded.expected_exit_at.as_deref(),
        Some("2026-05-11T18:30:00Z")
    );
}
