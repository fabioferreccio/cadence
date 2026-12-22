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
        StubTasks.fetch_assigned_tasks("acc", None).await,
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

struct FakeHolidayProvider {
    holidays: Vec<crate::domain::Holiday>,
}

impl crate::application::ports::HolidayProvider for FakeHolidayProvider {
    fn fetch_holidays<'a>(
        &'a self,
        _year: i32,
        _country_code: &'a str,
    ) -> BoxFuture<'a, Result<Vec<crate::domain::Holiday>, AppError>> {
        let list = self.holidays.clone();
        Box::pin(async move { Ok(list) })
    }
}

#[tokio::test]
async fn v020_skills_seeded_holidays_sync_cache_and_alert_suppression() {
    // Arrange
    let clock = Arc::new(FakeClock::new(utc(9, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let stub = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let holiday_provider = Arc::new(FakeHolidayProvider {
        holidays: vec![crate::domain::Holiday {
            date: "2026-05-11".to_string(),
            country_code: "BR".to_string(),
            scope: crate::domain::HolidayScope::National,
            name: "Feriado Teste".to_string(),
            source: crate::domain::HolidaySource::Brasilapi,
        }],
    });
    let svc =
        build_service(clock, secrets, stub.clone(), stub).with_holiday_provider(holiday_provider);

    // Act
    let skills = svc.list_ai_skills().unwrap();
    let synced = svc.sync_holidays(2026).await.unwrap();
    let cached = svc.list_holidays(2026, None).unwrap();
    let state_holiday = svc.get_bootstrap_state().unwrap();

    let custom = svc
        .add_custom_holiday(crate::application::dto::CustomHolidayInput {
            date: "2026-05-20".to_string(),
            country_code: "BR".to_string(),
            scope: crate::domain::HolidayScope::Municipal,
            name: "Aniversário".to_string(),
        })
        .unwrap();
    let after_add = svc.list_holidays(2026, Some("BR".to_string())).unwrap();
    svc.delete_holiday("2026-05-20", "BR", crate::domain::HolidayScope::Municipal)
        .unwrap();
    let after_del = svc.list_holidays(2026, Some("BR".to_string())).unwrap();

    // Assert
    assert_eq!(skills.len(), 4);
    assert_eq!(synced.len(), 1);
    assert_eq!(cached.len(), 1);
    assert!(state_holiday.is_holiday_today);
    assert_eq!(
        state_holiday.today_holiday_name.as_deref(),
        Some("Feriado Teste")
    );
    assert!(state_holiday.dnd.suppress_tier2_tier3);
    assert_eq!(custom.source, crate::domain::HolidaySource::Manual);
    assert_eq!(after_add.len(), 2);
    assert_eq!(after_del.len(), 1);
}

#[test]
fn v020_backup_export_never_contains_keychain_secrets_and_supports_merge_replace() {
    // Arrange
    let clock = Arc::new(FakeClock::new(utc(9, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let stub = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock, secrets.clone(), stub.clone(), stub);

    let _acc = svc
        .register_oauth_account_with_tokens(
            &ConnectOAuthInput {
                provider: "google_calendar".to_string(),
                label: "Work Google".to_string(),
                client_id: "public-client".to_string(),
            },
            "SUPER_SECRET_ACCESS_TOKEN_123",
            Some("SUPER_SECRET_REFRESH_TOKEN_456"),
        )
        .unwrap();

    svc.add_custom_holiday(crate::application::dto::CustomHolidayInput {
        date: "2026-05-20".to_string(),
        country_code: "BR".to_string(),
        scope: crate::domain::HolidayScope::Custom,
        name: "Local Holiday".to_string(),
    })
    .unwrap();

    // Act
    let exported = svc.export_backup(crate::domain::BackupScope::Full).unwrap();
    svc.delete_holiday("2026-05-20", "BR", crate::domain::HolidayScope::Custom)
        .unwrap();
    let merged = svc
        .import_backup(&exported.content, crate::domain::ImportMode::Merge)
        .unwrap();
    let replaced = svc
        .import_backup(&exported.content, crate::domain::ImportMode::Replace)
        .unwrap();
    let holidays_after = svc.list_holidays(2026, Some("BR".to_string())).unwrap();

    // Assert
    assert!(!exported.content.contains("SUPER_SECRET_ACCESS_TOKEN_123"));
    assert!(!exported.content.contains("SUPER_SECRET_REFRESH_TOKEN_456"));
    assert!(!exported.content.contains("refresh_token"));
    assert!(!exported.content.contains("access_token"));
    assert!(!exported.content.contains("client_secret"));
    assert!(merged.restored_sections.contains(&"holidays".to_string()));
    assert!(replaced
        .restored_sections
        .contains(&"workday_settings".to_string()));
    assert_eq!(holidays_after.len(), 1);
    assert_eq!(holidays_after[0].name, "Local Holiday");
}

#[tokio::test]
async fn v020_rebalance_day_and_local_ai_config_and_reports() {
    // Arrange
    let clock = Arc::new(FakeClock::new(utc(9, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let stub = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock, secrets, stub.clone(), stub);

    // Act
    let bad_cfg = svc.save_local_ai_config(crate::domain::LocalAiConfig {
        enabled: true,
        provider: crate::domain::LocalAiProviderKind::Ollama,
        base_url: "https://api.openai.com".to_string(),
        model: "gpt-4o".to_string(),
        updated_at: String::new(),
    });
    let ok_cfg = svc
        .save_local_ai_config(crate::domain::LocalAiConfig {
            enabled: false,
            provider: crate::domain::LocalAiProviderKind::Ollama,
            base_url: "http://localhost:11434".to_string(),
            model: "llama3.2:3b".to_string(),
            updated_at: String::new(),
        })
        .unwrap();
    let health = svc.check_local_ai_health().await.unwrap();
    let reb = svc.rebalance_day("2026-05-11").await.unwrap();
    let daily = svc.get_daily_report("2026-05-11").unwrap();
    let monthly = svc.get_monthly_report("2026-05").unwrap();
    let exp_csv = svc.export_report("daily", "2026-05-11", "csv").unwrap();
    let exp_md = svc.export_report("monthly", "2026-05", "markdown").unwrap();

    // Assert
    assert!(bad_cfg.is_err());
    assert_eq!(ok_cfg.base_url, "http://localhost:11434");
    assert!(!health.online);
    assert_eq!(health.mode, "deterministic");
    assert_eq!(reb.source, "deterministic_fallback");
    assert!(!reb.blocks.is_empty());
    assert_eq!(daily.workday_date, "2026-05-11");
    assert_eq!(monthly.year_month, "2026-05");
    assert!(exp_csv.filename.ends_with(".csv"));
    assert!(exp_md.filename.ends_with(".md"));
}

// --- v0.3.0 Service Integration Tests ---

struct FakeMessagingProvider {
    demands: Vec<crate::application::ports::FetchedDemand>,
}

impl MessagingProvider for FakeMessagingProvider {
    fn poll_demands<'a>(
        &'a self,
        _account_id: &'a str,
        _since_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<crate::application::ports::FetchedDemand>, AppError>> {
        let out = self.demands.clone();
        Box::pin(async move { Ok(out) })
    }

    fn send_reply<'a>(
        &'a self,
        _account_id: &'a str,
        _channel_id: &'a str,
        _thread_ts: Option<&'a str>,
        _text: &'a str,
    ) -> BoxFuture<'a, Result<Option<String>, AppError>> {
        Box::pin(async move { Ok(Some("1778509999.000100".to_string())) })
    }
}

struct FakeTaskProvider {
    tasks: Vec<crate::application::ports::FetchedTask>,
}

impl TaskProvider for FakeTaskProvider {
    fn fetch_assigned_tasks<'a>(
        &'a self,
        _account_id: &'a str,
        _base_url: Option<&'a str>,
    ) -> BoxFuture<'a, Result<Vec<crate::application::ports::FetchedTask>, AppError>> {
        let out = self.tasks.clone();
        Box::pin(async move { Ok(out) })
    }
}

struct WritableStubCalendarProvider;

impl CalendarProvider for WritableStubCalendarProvider {
    fn authenticate<'a>(
        &'a self,
        _account_id: &'a str,
    ) -> BoxFuture<'a, Result<AuthStatus, AppError>> {
        Box::pin(async { Ok(AuthStatus::Connected) })
    }

    fn fetch_events<'a>(
        &'a self,
        _account_id: &'a str,
        _base_url: Option<&'a str>,
        _start_utc: DateTime<Utc>,
        _end_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<FetchedCalendarEvent>, AppError>> {
        Box::pin(async { Ok(vec![]) })
    }

    fn create_event<'a>(
        &'a self,
        _account_id: &'a str,
        draft: &'a crate::application::ports::ExternalEventDraft,
    ) -> BoxFuture<'a, Result<FetchedCalendarEvent, AppError>> {
        let d = draft.clone();
        Box::pin(async move {
            Ok(FetchedCalendarEvent {
                external_id: "gcal-created-1".to_string(),
                title: d.title,
                start_at: d.start_at,
                end_at: d.end_at,
                status: CalendarSlotStatus::Busy,
                rsvp_status: RsvpStatus::Accepted,
            })
        })
    }

    fn respond_to_event<'a>(
        &'a self,
        _account_id: &'a str,
        external_id: &'a str,
        rsvp: crate::application::ports::RsvpChoice,
        _notify_organizer: bool,
    ) -> BoxFuture<'a, Result<crate::application::ports::RsvpResult, AppError>> {
        let ext = external_id.to_string();
        let st = match rsvp {
            crate::application::ports::RsvpChoice::Accepted => RsvpStatus::Accepted,
            crate::application::ports::RsvpChoice::Declined => RsvpStatus::Declined,
            crate::application::ports::RsvpChoice::Tentative => RsvpStatus::Tentative,
        };
        Box::pin(async move {
            Ok(crate::application::ports::RsvpResult {
                external_id: ext,
                rsvp_status: st,
            })
        })
    }
}

#[test]
fn connect_pat_account_isolates_token_in_secret_store_and_disconnect_wipes_it() {
    // Arrange
    use crate::application::dto::ConnectPatInput;
    use crate::application::ports::SecretStore;

    let db = Database::open_in_memory().unwrap();
    let clock = Arc::new(FakeClock::new(utc(9, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let stub = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = CadenceAppService::new(
        db,
        clock,
        secrets.clone(),
        stub.clone(),
        stub.clone(),
        stub,
        5,
    )
    .unwrap();

    // Act
    let acc = svc
        .connect_pat_account(ConnectPatInput {
            provider: "gitlab".to_string(),
            label: "Corp GitLab".to_string(),
            base_url: Some("https://git.corp.local/".to_string()),
            token: "glpat-super-secret-token".to_string(),
        })
        .unwrap();
    let stored_before = secrets
        .get_secret(&format!("pat:{}:token", acc.id))
        .unwrap();
    let backup = svc.export_backup(crate::domain::BackupScope::Full).unwrap();
    svc.disconnect_account(&acc.id).unwrap();
    let stored_after = secrets
        .get_secret(&format!("pat:{}:token", acc.id))
        .unwrap();

    // Assert
    assert_eq!(stored_before.as_deref(), Some("glpat-super-secret-token"));
    assert!(!backup.content.contains("glpat-super-secret-token"));
    assert!(stored_after.is_none());
}

#[tokio::test]
async fn external_calendar_writes_enforce_opt_in_write_enabled_flag() {
    // Arrange
    use crate::application::dto::{ExternalCalendarEventDraft, RsvpCalendarInput};
    use crate::application::ports::RsvpChoice;

    let db = Database::open_in_memory().unwrap();
    let clock = Arc::new(FakeClock::new(utc(9, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let stub = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let writable_google = Arc::new(WritableStubCalendarProvider);
    let svc =
        CadenceAppService::new(db, clock, secrets, stub.clone(), writable_google, stub, 5).unwrap();

    let acc = svc
        .register_oauth_account_with_tokens(
            &ConnectOAuthInput {
                provider: "google_calendar".to_string(),
                label: "Work Google".to_string(),
                client_id: "cid-1".to_string(),
            },
            "access-1",
            None,
        )
        .unwrap();

    let draft = ExternalCalendarEventDraft {
        account_id: acc.id.clone(),
        workday_date: "2026-05-11".to_string(),
        title: "Design Review".to_string(),
        start_time: "14:00".to_string(),
        duration_min: 30,
    };

    // Act: rejected before opt-in
    let err_before = svc.create_external_event(draft.clone()).await;
    let opted_in = svc.set_account_write_enabled(&acc.id, true).unwrap();
    let created = svc.create_external_event(draft).await.unwrap();

    // Disable again and verify RSVP with notify_organizer=true is rejected
    let _ = svc.set_account_write_enabled(&acc.id, false).unwrap();
    let rsvp_blocked = svc
        .respond_to_calendar_event(RsvpCalendarInput {
            slot_id: created.id.clone(),
            rsvp: RsvpChoice::Declined,
            notify_organizer: true,
        })
        .await;

    // Re-enable and verify RSVP with notify_organizer=true succeeds
    let _ = svc.set_account_write_enabled(&acc.id, true).unwrap();
    let rsvp_ok = svc
        .respond_to_calendar_event(RsvpCalendarInput {
            slot_id: created.id.clone(),
            rsvp: RsvpChoice::Tentative,
            notify_organizer: true,
        })
        .await
        .unwrap();

    // Assert
    assert!(matches!(err_before, Err(AppError::Validation(_))));
    assert!(opted_in.write_enabled);
    assert_eq!(created.external_id, "gcal-created-1");
    assert!(matches!(rsvp_blocked, Err(AppError::Validation(_))));
    assert!(rsvp_ok.external_synced);
    assert_eq!(rsvp_ok.rsvp_status, RsvpStatus::Tentative);
}

#[tokio::test]
async fn demands_fifo_queue_draft_and_hitl_send_reply_marks_done() {
    // Arrange
    use crate::application::dto::ConnectPatInput;
    use crate::application::ports::FetchedDemand;
    use crate::domain::{DemandStatus, DemandUrgency};

    let db = Database::open_in_memory().unwrap();
    let clock = Arc::new(FakeClock::new(utc(10, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let stub = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let slack = Arc::new(FakeMessagingProvider {
        demands: vec![
            FetchedDemand {
                external_id: "C1:200".to_string(),
                channel_id: Some("C1".to_string()),
                thread_ts: Some("200".to_string()),
                requester: "Bob".to_string(),
                channel_label: Some("#dev".to_string()),
                raw_preview: "Second message".to_string(),
                urgency_flag: DemandUrgency::Normal,
                received_at: utc(9, 30, 0),
            },
            FetchedDemand {
                external_id: "C1:100".to_string(),
                channel_id: Some("C1".to_string()),
                thread_ts: Some("100".to_string()),
                requester: "Alice".to_string(),
                channel_label: Some("#dev".to_string()),
                raw_preview: "First message".to_string(),
                urgency_flag: DemandUrgency::UrgentSuggested,
                received_at: utc(9, 10, 0),
            },
        ],
    });
    let svc = CadenceAppService::new(db, clock, secrets, stub.clone(), stub.clone(), stub, 5)
        .unwrap()
        .with_slack_provider(slack);

    let _ = svc
        .connect_pat_account(ConnectPatInput {
            provider: "slack".to_string(),
            label: "Workspace Slack".to_string(),
            base_url: None,
            token: "xoxb-test".to_string(),
        })
        .unwrap();

    // Act
    let queue = svc.sync_demands().await.unwrap();
    let drafts = svc.draft_demand_replies(&queue[0].id).await.unwrap();
    let delivery = svc
        .send_demand_reply(&queue[0].id, &drafts.options[0].text)
        .await
        .unwrap();
    let remaining = svc.list_demand_queue(false).unwrap();
    let all = svc.list_demand_queue(true).unwrap();

    // Assert
    assert_eq!(queue.len(), 2);
    assert_eq!(queue[0].requester, "Alice"); // Strict FIFO: 09:10 before 09:30
    assert_eq!(queue[1].requester, "Bob");
    assert_eq!(drafts.options.len(), 3);
    assert_eq!(drafts.source, "deterministic_fallback");
    assert!(delivery.delivered);
    assert_eq!(remaining.len(), 1);
    assert_eq!(remaining[0].requester, "Bob");
    assert_eq!(
        all.iter().find(|d| d.id == queue[0].id).unwrap().status,
        DemandStatus::Done
    );
}

#[tokio::test]
async fn tasks_sync_auto_correlate_manual_link_bind_to_block_and_triage_fallback() {
    // Arrange
    use crate::application::dto::ConnectPatInput;
    use crate::application::ports::FetchedTask;
    use crate::domain::{PipelineStatus, TaskProviderKind, TaskStatus, TaskType};

    let db = Database::open_in_memory().unwrap();
    let clock = Arc::new(FakeClock::new(utc(9, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let stub = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let gitlab = Arc::new(FakeTaskProvider {
        tasks: vec![FetchedTask {
            provider: TaskProviderKind::Gitlab,
            external_id: "!42".to_string(),
            task_type: TaskType::MergeRequest,
            title: "fix: resolve CU-88 token refresh".to_string(),
            url: "https://gitlab.com/org/repo/-/merge_requests/42".to_string(),
            pipeline_status: Some(PipelineStatus::Failed),
            priority: None,
            due_at: None,
            status: TaskStatus::Open,
        }],
    });
    let clickup = Arc::new(FakeTaskProvider {
        tasks: vec![FetchedTask {
            provider: TaskProviderKind::Clickup,
            external_id: "88".to_string(),
            task_type: TaskType::Task,
            title: "Token refresh reliability".to_string(),
            url: "https://app.clickup.com/t/88".to_string(),
            pipeline_status: None,
            priority: Some("high".to_string()),
            due_at: Some("2026-05-12T18:00:00Z".to_string()),
            status: TaskStatus::InProgress,
        }],
    });
    let svc = CadenceAppService::new(db, clock, secrets, stub.clone(), stub.clone(), stub, 5)
        .unwrap()
        .with_gitlab_provider(gitlab)
        .with_clickup_provider(clickup);

    let _ = svc
        .connect_pat_account(ConnectPatInput {
            provider: "gitlab".to_string(),
            label: "GitLab".to_string(),
            base_url: None,
            token: "glpat-1".to_string(),
        })
        .unwrap();
    let _ = svc
        .connect_pat_account(ConnectPatInput {
            provider: "clickup".to_string(),
            label: "ClickUp".to_string(),
            base_url: None,
            token: "pk_1".to_string(),
        })
        .unwrap();

    // Act
    let tasks = svc.sync_tasks().await.unwrap();
    let gl_task = tasks
        .iter()
        .find(|t| t.provider == TaskProviderKind::Gitlab)
        .unwrap();
    let cu_task = tasks
        .iter()
        .find(|t| t.provider == TaskProviderKind::Clickup)
        .unwrap();

    let boot_before = svc.get_bootstrap_state().unwrap();
    let active_block_id = boot_before.timer.active_block_id.clone().unwrap();
    let updated_blocks = svc
        .bind_task_to_block(&active_block_id, Some(&gl_task.id))
        .unwrap();
    let boot_after = svc.get_bootstrap_state().unwrap();
    let triage = svc.triage_tasks_ai().await.unwrap();

    // Manual unlink & relink
    svc.unlink_task_correlation(&gl_task.id, &cu_task.id)
        .unwrap();
    let manual_link = svc.link_task_correlation(&gl_task.id, &cu_task.id).unwrap();

    // Assert
    assert_eq!(tasks.len(), 2);
    assert!(gl_task.correlated_task_ids.contains(&cu_task.id));
    assert!(updated_blocks
        .iter()
        .any(|b| b.id == active_block_id && b.task_id.as_deref() == Some(gl_task.id.as_str())));
    assert_eq!(
        boot_after.timer.active_block_title.as_deref(),
        Some(gl_task.title.as_str())
    );
    assert_eq!(triage.source, "deterministic_fallback");
    assert_eq!(triage.ranked[0].task_id, gl_task.id); // Failed pipeline ranked #1
    assert_eq!(manual_link.correlation_source, "manual");
}

#[test]
fn v040_adjust_timecard_and_time_off_zero_target_and_suppress_alerts() {
    use crate::application::dto::{AdjustTimecardInput, SaveTimeOffInput};

    // Arrange
    let clock = Arc::new(FakeClock::new(utc(10, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let empty = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock, secrets, empty.clone(), empty);
    let today = svc.clock().today_date(); // 2026-05-11

    // Act: retroactive adjustment for previous Friday (2026-05-08)
    let adjusted = svc
        .adjust_timecard(AdjustTimecardInput {
            workday_date: "2026-05-08".to_string(),
            clock_in: Some("2026-05-08T09:00:00Z".to_string()),
            lunch_out: Some("2026-05-08T12:00:00Z".to_string()),
            lunch_in: Some("2026-05-08T13:00:00Z".to_string()),
            clock_out: Some("2026-05-08T18:00:00Z".to_string()),
            reason: Some("Forgot to punch out".to_string()),
        })
        .expect("adjust_timecard succeeds");

    // Add vacation covering today (2026-05-11..2026-05-12)
    let saved_to = svc
        .save_time_off(SaveTimeOffInput {
            id: None,
            kind: "vacation".to_string(),
            start_date: today.clone(),
            end_date: "2026-05-12".to_string(),
            label: "Family Trip".to_string(),
        })
        .expect("save_time_off succeeds");
    let listed_to = svc.list_time_off().expect("list_time_off succeeds");
    let boot = svc.get_bootstrap_state().expect("bootstrap succeeds");
    let daily = svc.get_daily_report(&today).expect("daily report succeeds");
    let monthly = svc
        .get_monthly_report("2026-05")
        .expect("monthly report succeeds");

    // Delete time-off and verify cleanup
    svc.delete_time_off(&saved_to.id)
        .expect("delete_time_off succeeds");
    let after_delete = svc.list_time_off().expect("list_time_off after delete");

    // Assert
    assert_eq!(adjusted.actual_work_min, 480);
    assert_eq!(adjusted.balance_min, 0);
    assert_eq!(
        adjusted.adjustment_reason.as_deref(),
        Some("Forgot to punch out")
    );
    assert_eq!(listed_to.len(), 1);
    assert_eq!(listed_to[0].label, "Family Trip");
    assert!(boot.is_holiday_today);
    assert_eq!(boot.today_holiday_name.as_deref(), Some("Family Trip"));
    assert!(boot.dnd.suppress_tier2_tier3);
    assert_eq!(daily.target_work_min, 0);
    assert!(monthly
        .rows
        .iter()
        .any(|r| r.workday_date == today && r.target_work_min == 0));
    assert!(after_delete.is_empty());
}

#[test]
fn v050_local_wall_clock_brazil_offset_computes_expected_exit() {
    // Arrange: 11:47 UTC with -180 min offset (-03:00 Brazil) => 08:47 local wall clock.
    let clock = Arc::new(FakeClock::new(utc(11, 47, 0)).with_local_offset_min(-180));
    let secrets = Arc::new(InMemorySecretStore::new());
    let empty = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock, secrets, empty.clone(), empty);
    let mut settings = svc.get_bootstrap_state().expect("boot").settings;
    // 08:30 -> 17:54 with 60m lunch => 504m target work (8h24m) + 60m lunch = 9h24m span.
    settings.start_time = "08:30".to_string();
    settings.end_time = "17:54".to_string();
    settings.lunch_duration_min = 60;
    svc.save_settings(settings).expect("save_settings");

    // Act
    let session = svc
        .punch_timecard(TimecardPunch::ClockIn)
        .expect("clock in");

    // Assert: 08:47 + 9h24m = 18:11
    assert_eq!(session.clock_in_at.as_deref(), Some("2026-05-11T08:47:00Z"));
    assert_eq!(
        session.expected_exit_at.as_deref(),
        Some("2026-05-11T18:11:00Z")
    );
}

#[test]
fn v050_clock_in_auto_orchestrates_timer_and_live_worked_min() {
    // Arrange
    let clock = Arc::new(FakeClock::new(utc(9, 30, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let empty = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock.clone(), secrets, empty.clone(), empty);

    // Act: ClockIn auto-starts the next planned focus block
    let _ = svc
        .punch_timecard(TimecardPunch::ClockIn)
        .expect("clock in");
    let after_clock_in = svc.get_bootstrap_state().expect("boot after clock in");

    // Advance 15 minutes and tick to trigger minute-change timecard_updated
    clock.advance(15 * 60);
    let tick_res = svc.tick().expect("tick");
    let after_15m = svc.get_bootstrap_state().expect("boot after 15m");

    // Assert
    assert_eq!(
        after_clock_in.timer.state,
        crate::domain::TimerRunState::Running
    );
    assert!(tick_res.timecard_updated.is_some());
    assert_eq!(after_15m.session.actual_work_min, 15);
}

#[test]
fn v050_adjust_timecard_accepts_hh_mm_and_zero_target_on_weekend() {
    // Arrange
    let clock = Arc::new(FakeClock::new(utc(10, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let empty = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock, secrets, empty.clone(), empty);

    // Act: HH:MM on Friday 2026-05-08 and HH:MM on Saturday 2026-05-09 (weekend)
    let fri = svc
        .adjust_timecard(crate::application::dto::AdjustTimecardInput {
            workday_date: "2026-05-08".to_string(),
            clock_in: Some("09:00".to_string()),
            lunch_out: Some("12:00".to_string()),
            lunch_in: Some("13:00".to_string()),
            clock_out: Some("18:00".to_string()),
            reason: Some("Manual HH:MM".to_string()),
        })
        .expect("friday adjust");
    let sat = svc
        .adjust_timecard(crate::application::dto::AdjustTimecardInput {
            workday_date: "2026-05-09".to_string(),
            clock_in: Some("10:00".to_string()),
            lunch_out: None,
            lunch_in: None,
            clock_out: Some("12:00".to_string()),
            reason: Some("Weekend deploy".to_string()),
        })
        .expect("saturday adjust");

    // Assert
    assert_eq!(fri.actual_work_min, 480);
    assert_eq!(fri.target_work_min, 480);
    assert_eq!(fri.balance_min, 0);
    assert_eq!(sat.target_work_min, 0);
    assert_eq!(sat.actual_work_min, 120);
    assert_eq!(sat.balance_min, 120);
}

#[test]
fn v050_workday_map_mid_month_start_and_missing_punch() {
    // Arrange: Today is Monday 2026-05-11
    let clock = Arc::new(FakeClock::new(utc(10, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let empty = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock, secrets, empty.clone(), empty);

    // Act: Set tracking start date to Wednesday 2026-05-06
    let map = svc
        .set_tracking_start_date(Some("2026-05-06".to_string()))
        .expect("set_tracking_start_date");

    // Assert: 2026-05-05 (Tue) is PreTracking; 2026-05-06 (Wed), 07 (Thu), 08 (Fri) are MissingPunch
    let day5 = map
        .days
        .iter()
        .find(|d| d.workday_date == "2026-05-05")
        .unwrap();
    let day6 = map
        .days
        .iter()
        .find(|d| d.workday_date == "2026-05-06")
        .unwrap();
    assert_eq!(map.effective_start_date, "2026-05-06");
    assert_eq!(day5.status, crate::domain::WorkdayCellStatus::PreTracking);
    assert_eq!(day6.status, crate::domain::WorkdayCellStatus::MissingPunch);
    assert_eq!(map.missing_punch_days, 3);
}

#[test]
fn v050_tick_dnd_cache_invalidation_on_manual_dnd() {
    // Arrange
    let clock = Arc::new(FakeClock::new(utc(10, 0, 0)));
    let secrets = Arc::new(InMemorySecretStore::new());
    let empty = Arc::new(StubProvider {
        events: vec![],
        fail_expired: false,
    });
    let svc = build_service(clock.clone(), secrets, empty.clone(), empty);

    // Act: Prime cache via tick(), then toggle manual DND within 15s TTL and tick() again
    let t1 = svc.tick().expect("tick 1");
    let _ = svc.set_manual_dnd(true).expect("set_manual_dnd");
    clock.advance(2);
    let t2 = svc.tick().expect("tick 2");

    // Assert
    assert!(!t1.dnd.active);
    assert!(t2.dnd.active);
    assert!(t2.dnd.manual_enabled);
}
