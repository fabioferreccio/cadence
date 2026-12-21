use std::sync::Arc;
use std::time::Duration;

use tauri::{AppHandle, Manager, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::application::dto::{
    AccountDto, BootstrapState, ConnectIcsInput, ConnectOAuthInput, DndStateDto, LocalEventDraft,
    MonitorRectDto, ScheduleBlockDto, SyncStatusEvent, TimerSnapshotDto, TimerTickEvent,
    WellnessDailyLogDto, WidgetBoundsDto, WorkdaySessionDto,
};
use crate::application::error::AppError;
use crate::application::services::CadenceAppService;
use crate::domain::{SleepGapResolution, TimecardPunch, TimerAction, WorkdaySettings};
use crate::infrastructure::adapters::google_calendar::{
    GOOGLE_AUTH_ENDPOINT, GOOGLE_CALENDAR_READONLY_SCOPE, GOOGLE_TOKEN_ENDPOINT,
};
use crate::infrastructure::adapters::oauth_pkce::{
    bind_loopback_listener, build_authorization_url, exchange_code_for_tokens,
    parse_callback_query, PkceChallenge,
};
use crate::infrastructure::adapters::outlook_calendar::{
    OUTLOOK_AUTH_ENDPOINT, OUTLOOK_READONLY_SCOPE, OUTLOOK_TOKEN_ENDPOINT,
};
use crate::presentation::error::CommandError;
use crate::presentation::events::{
    emit_schedule_updated, emit_sync_status, emit_timecard_updated, emit_timer_tick,
};
use crate::presentation::tray::update_tray_state;

pub type SharedService = Arc<CadenceAppService>;

pub fn apply_mini_widget_visibility(app: &AppHandle, visible: bool) {
    if let Some(window) = app.get_webview_window("mini-widget") {
        if visible {
            let _ = window.show();
        } else {
            let _ = window.hide();
        }
    }
}

pub fn toggle_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let is_visible = window.is_visible().unwrap_or(false);
        if is_visible {
            let _ = window.hide();
        } else {
            let _ = window.show();
            let _ = window.set_focus();
        }
    }
}

fn open_system_browser(url: &str) {
    #[cfg(target_os = "windows")]
    {
        let _ = std::process::Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("open").arg(url).spawn();
    }
    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("xdg-open").arg(url).spawn();
    }
}

#[tauri::command]
pub fn get_bootstrap_state(
    service: State<'_, SharedService>,
) -> Result<BootstrapState, CommandError> {
    service.get_bootstrap_state().map_err(CommandError::from)
}

#[tauri::command]
pub fn save_settings(
    app: AppHandle,
    service: State<'_, SharedService>,
    settings: WorkdaySettings,
) -> Result<BootstrapState, CommandError> {
    let state = service
        .save_settings(settings)
        .map_err(CommandError::from)?;
    emit_schedule_updated(&app, &state.workday_date);
    if state.dnd.hide_mini_widget {
        apply_mini_widget_visibility(&app, false);
    }
    update_tray_state(&app, &state.timer, &state.dnd);
    Ok(state)
}

#[tauri::command]
pub fn complete_onboarding(
    app: AppHandle,
    service: State<'_, SharedService>,
    start_time: String,
    end_time: String,
    lunch_time: String,
) -> Result<BootstrapState, CommandError> {
    let state = service
        .complete_onboarding(start_time, end_time, lunch_time)
        .map_err(CommandError::from)?;
    emit_schedule_updated(&app, &state.workday_date);
    update_tray_state(&app, &state.timer, &state.dnd);
    Ok(state)
}

#[tauri::command]
pub fn punch_timecard(
    app: AppHandle,
    service: State<'_, SharedService>,
    punch: TimecardPunch,
) -> Result<WorkdaySessionDto, CommandError> {
    let session = service.punch_timecard(punch).map_err(CommandError::from)?;
    let event = service.build_timecard_updated_event(&session);
    emit_timecard_updated(&app, &event);
    Ok(session)
}

#[tauri::command]
pub fn authorize_overtime(
    app: AppHandle,
    service: State<'_, SharedService>,
    minutes: i64,
    reason: Option<String>,
) -> Result<WorkdaySessionDto, CommandError> {
    let session = service
        .authorize_overtime(minutes, reason)
        .map_err(CommandError::from)?;
    let event = service.build_timecard_updated_event(&session);
    emit_timecard_updated(&app, &event);
    Ok(session)
}

#[tauri::command]
pub fn log_wellness(
    service: State<'_, SharedService>,
    kind: String,
) -> Result<WellnessDailyLogDto, CommandError> {
    service.log_wellness(&kind).map_err(CommandError::from)
}

#[tauri::command]
pub fn timer_action(
    app: AppHandle,
    service: State<'_, SharedService>,
    action: TimerAction,
    snooze_min: Option<i64>,
) -> Result<TimerSnapshotDto, CommandError> {
    let snap = service
        .timer_action(action, snooze_min)
        .map_err(CommandError::from)?;
    emit_timer_tick(&app, &TimerTickEvent::from(&snap));
    if let Ok(dnd) = service.get_dnd_state() {
        update_tray_state(&app, &snap, &dnd);
    }
    Ok(snap)
}

#[tauri::command]
pub fn create_local_event(
    app: AppHandle,
    service: State<'_, SharedService>,
    draft: LocalEventDraft,
) -> Result<Vec<ScheduleBlockDto>, CommandError> {
    let workday_date = draft.workday_date.clone();
    let blocks = service
        .create_local_event(draft)
        .map_err(CommandError::from)?;
    emit_schedule_updated(&app, &workday_date);
    Ok(blocks)
}

#[tauri::command]
pub fn hide_calendar_slot(
    app: AppHandle,
    service: State<'_, SharedService>,
    slot_id: String,
    hidden: bool,
) -> Result<BootstrapState, CommandError> {
    let state = service
        .hide_calendar_slot(&slot_id, hidden)
        .map_err(CommandError::from)?;
    emit_schedule_updated(&app, &state.workday_date);
    if state.dnd.hide_mini_widget {
        apply_mini_widget_visibility(&app, false);
    }
    update_tray_state(&app, &state.timer, &state.dnd);
    Ok(state)
}

#[tauri::command]
pub fn set_manual_dnd(
    app: AppHandle,
    service: State<'_, SharedService>,
    enabled: bool,
) -> Result<DndStateDto, CommandError> {
    let dnd = service
        .set_manual_dnd(enabled)
        .map_err(CommandError::from)?;
    if dnd.hide_mini_widget {
        apply_mini_widget_visibility(&app, false);
    }
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    if let Ok(state) = service.get_bootstrap_state() {
        update_tray_state(&app, &state.timer, &dnd);
    }
    Ok(dnd)
}

#[tauri::command]
pub async fn sync_calendars(
    app: AppHandle,
    service: State<'_, SharedService>,
) -> Result<Vec<AccountDto>, CommandError> {
    let outcome = service.sync_calendars().await.map_err(CommandError::from)?;
    for ev in &outcome.events {
        emit_sync_status(&app, ev);
    }
    emit_schedule_updated(&app, &outcome.workday_date);
    Ok(outcome.accounts)
}

#[tauri::command]
pub async fn connect_ics_account(
    app: AppHandle,
    service: State<'_, SharedService>,
    input: ConnectIcsInput,
) -> Result<AccountDto, CommandError> {
    let account = service
        .connect_ics_account(input)
        .await
        .map_err(CommandError::from)?;
    emit_sync_status(
        &app,
        &SyncStatusEvent {
            account_id: account.id.clone(),
            status: account.auth_status.as_str().to_string(),
            message: None,
        },
    );
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(account)
}

#[tauri::command]
pub async fn connect_oauth_account(
    app: AppHandle,
    service: State<'_, SharedService>,
    input: ConnectOAuthInput,
) -> Result<AccountDto, CommandError> {
    let (auth_endpoint, token_endpoint, scope) = match input.provider.as_str() {
        "google_calendar" => (
            GOOGLE_AUTH_ENDPOINT,
            GOOGLE_TOKEN_ENDPOINT,
            GOOGLE_CALENDAR_READONLY_SCOPE,
        ),
        "outlook" => (
            OUTLOOK_AUTH_ENDPOINT,
            OUTLOOK_TOKEN_ENDPOINT,
            OUTLOOK_READONLY_SCOPE,
        ),
        other => {
            return Err(CommandError::from(AppError::Validation(format!(
                "unsupported OAuth provider '{other}'"
            ))));
        }
    };

    if input.client_id.trim().is_empty() {
        return Err(CommandError::from(AppError::Validation(
            "OAuth client_id is required".to_string(),
        )));
    }

    let (listener, port) = bind_loopback_listener().await.map_err(CommandError::from)?;
    let redirect_uri = format!("http://127.0.0.1:{port}/oauth/callback");
    let pkce = PkceChallenge::generate();
    let auth_url = build_authorization_url(
        auth_endpoint,
        input.client_id.trim(),
        &redirect_uri,
        scope,
        &pkce,
    )
    .map_err(CommandError::from)?;

    open_system_browser(&auth_url);

    let (mut stream, _) = tokio::time::timeout(Duration::from_secs(120), listener.accept())
        .await
        .map_err(|_| CommandError::from(AppError::Provider("OAuth login timed out".to_string())))?
        .map_err(|e| {
            CommandError::from(AppError::Provider(format!("loopback accept failed: {e}")))
        })?;

    let mut buf = [0u8; 4096];
    let n = stream.read(&mut buf).await.map_err(|e| {
        CommandError::from(AppError::Provider(format!("loopback read failed: {e}")))
    })?;
    let request = String::from_utf8_lossy(&buf[..n]);
    let request_line = request.lines().next().unwrap_or("");

    let code = match parse_callback_query(request_line, &pkce.state) {
        Ok(c) => {
            let body = "<html><body><h2>Cadence connected.</h2><p>You can close this tab and return to Cadence.</p></body></html>";
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = stream.write_all(resp.as_bytes()).await;
            c
        }
        Err(err) => {
            let body = "<html><body><h2>Cadence authorization failed.</h2><p>Please retry from Cadence.</p></body></html>";
            let resp = format!(
                "HTTP/1.1 400 Bad Request\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
                body.len()
            );
            let _ = stream.write_all(resp.as_bytes()).await;
            return Err(CommandError::from(err));
        }
    };

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| CommandError::from(AppError::Provider(format!("HTTP client error: {e}"))))?;

    let tokens = exchange_code_for_tokens(
        &client,
        token_endpoint,
        input.client_id.trim(),
        &code,
        &redirect_uri,
        &pkce.code_verifier,
    )
    .await
    .map_err(CommandError::from)?;

    let account = service
        .register_oauth_account_with_tokens(
            &input,
            &tokens.access_token,
            tokens.refresh_token.as_deref(),
        )
        .map_err(CommandError::from)?;

    emit_sync_status(
        &app,
        &SyncStatusEvent {
            account_id: account.id.clone(),
            status: "ok".to_string(),
            message: None,
        },
    );
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(account)
}

#[tauri::command]
pub fn disconnect_account(
    app: AppHandle,
    service: State<'_, SharedService>,
    account_id: String,
) -> Result<(), CommandError> {
    service
        .disconnect_account(&account_id)
        .map_err(CommandError::from)?;
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(())
}

#[tauri::command]
pub fn resolve_sleep_gap(
    app: AppHandle,
    service: State<'_, SharedService>,
    resolution: SleepGapResolution,
    gap_min: i64,
) -> Result<WorkdaySessionDto, CommandError> {
    let session = service
        .resolve_sleep_gap(resolution, gap_min)
        .map_err(CommandError::from)?;
    let event = service.build_timecard_updated_event(&session);
    emit_timecard_updated(&app, &event);
    Ok(session)
}

#[tauri::command]
pub fn set_mini_widget_visibility(app: AppHandle, visible: bool) -> Result<(), CommandError> {
    apply_mini_widget_visibility(&app, visible);
    Ok(())
}

#[tauri::command]
pub fn clamp_widget_bounds(
    service: State<'_, SharedService>,
    saved_x: i32,
    saved_y: i32,
    width: i32,
    height: i32,
    monitors: Vec<MonitorRectDto>,
) -> Result<WidgetBoundsDto, CommandError> {
    Ok(service.clamp_widget_bounds(saved_x, saved_y, width, height, &monitors))
}
