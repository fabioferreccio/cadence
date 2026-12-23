use std::sync::Arc;
use std::time::Duration;

use tauri::{AppHandle, Manager, State};
use tokio::io::{AsyncReadExt, AsyncWriteExt};

use crate::application::dto::{
    AccountDto, AdjustTimecardInput, BackupImportResult, BootstrapState, CalendarSlotDto,
    ConnectIcsInput, ConnectOAuthInput, ConnectPatInput, CustomHolidayInput, DayOverviewDto,
    DeliveryResultDto, DemandItemDto, DemandReplyDraftsDto, DndStateDto,
    ExternalCalendarEventDraft, GlobalShortcutItemDto, LocalEventDraft, MonitorRectDto,
    RebalanceResult, RsvpCalendarInput, RsvpCalendarResultDto, SaveTimeOffInput, ScheduleBlockDto,
    SyncStatusEvent, TaskCorrelationDto, TaskItemDto, TaskTriageResultDto, TimeOffEntryDto,
    TimecardUpdatedEvent, TimerSnapshotDto, TimerTickEvent, UpdateCheckResultDto,
    WellnessDailyLogDto, WidgetBoundsDto, WorkdaySessionDto,
};
use crate::application::error::AppError;
use crate::application::services::CadenceAppService;
use crate::domain::{
    AiAgentSkill, BackupScope, DailyReport, DemandStatus, Holiday, HolidayScope, ImportMode,
    LocalAiConfig, LocalAiHealth, MonthlyReport, ReportExportPayload, SleepGapResolution,
    TimecardPunch, TimerAction, WorkdayMap, WorkdaySettings,
};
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
use crate::presentation::shortcuts::apply_global_shortcuts;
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
    emit_schedule_updated(&app, &session.workday_date);
    if let Ok(snap) = service.current_timer_snapshot() {
        emit_timer_tick(&app, &TimerTickEvent::from(&snap));
        if let Ok(dnd) = service.get_dnd_state() {
            update_tray_state(&app, &snap, &dnd);
        }
    }
    if punch == TimecardPunch::ClockOut {
        apply_mini_widget_visibility(&app, false);
    }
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
pub fn revoke_overtime(
    app: AppHandle,
    service: State<'_, SharedService>,
    id: String,
) -> Result<WorkdaySessionDto, CommandError> {
    let session = service.revoke_overtime(&id).map_err(CommandError::from)?;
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
pub fn move_schedule_block(
    app: AppHandle,
    service: State<'_, SharedService>,
    block_id: String,
    new_start_time: String,
) -> Result<Vec<ScheduleBlockDto>, CommandError> {
    let blocks = service
        .move_schedule_block(&block_id, &new_start_time)
        .map_err(CommandError::from)?;
    let workday_date = blocks
        .first()
        .map(|b| b.workday_date.clone())
        .unwrap_or_else(|| service.clock().today_date());
    emit_schedule_updated(&app, &workday_date);
    Ok(blocks)
}

#[tauri::command]
pub fn delete_schedule_block(
    app: AppHandle,
    service: State<'_, SharedService>,
    block_id: String,
) -> Result<Vec<ScheduleBlockDto>, CommandError> {
    let blocks = service
        .delete_schedule_block(&block_id)
        .map_err(CommandError::from)?;
    let workday_date = blocks
        .first()
        .map(|b| b.workday_date.clone())
        .unwrap_or_else(|| service.clock().today_date());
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

#[tauri::command]
pub fn get_daily_report(
    service: State<'_, SharedService>,
    workday_date: String,
) -> Result<DailyReport, CommandError> {
    service
        .get_daily_report(&workday_date)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn get_monthly_report(
    service: State<'_, SharedService>,
    year_month: String,
) -> Result<MonthlyReport, CommandError> {
    service
        .get_monthly_report(&year_month)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn export_report(
    service: State<'_, SharedService>,
    scope: String,
    target: String,
    format: String,
) -> Result<ReportExportPayload, CommandError> {
    service
        .export_report(&scope, &target, &format)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn export_backup(
    service: State<'_, SharedService>,
    scope: BackupScope,
) -> Result<ReportExportPayload, CommandError> {
    service.export_backup(scope).map_err(CommandError::from)
}

#[tauri::command]
pub fn import_backup(
    app: AppHandle,
    service: State<'_, SharedService>,
    bundle_json: String,
    mode: ImportMode,
) -> Result<BackupImportResult, CommandError> {
    let result = service
        .import_backup(&bundle_json, mode)
        .map_err(CommandError::from)?;
    emit_schedule_updated(&app, &result.state.workday_date);
    update_tray_state(&app, &result.state.timer, &result.state.dnd);
    Ok(result)
}

#[tauri::command]
pub fn list_holidays(
    service: State<'_, SharedService>,
    year: i32,
    country_code: Option<String>,
) -> Result<Vec<Holiday>, CommandError> {
    service
        .list_holidays(year, country_code)
        .map_err(CommandError::from)
}

#[tauri::command]
pub async fn sync_holidays(
    app: AppHandle,
    service: State<'_, SharedService>,
    year: i32,
) -> Result<Vec<Holiday>, CommandError> {
    let holidays = service
        .sync_holidays(year)
        .await
        .map_err(CommandError::from)?;
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(holidays)
}

#[tauri::command]
pub fn add_custom_holiday(
    app: AppHandle,
    service: State<'_, SharedService>,
    input: CustomHolidayInput,
) -> Result<Holiday, CommandError> {
    let holiday = service
        .add_custom_holiday(input)
        .map_err(CommandError::from)?;
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(holiday)
}

#[tauri::command]
pub fn delete_holiday(
    app: AppHandle,
    service: State<'_, SharedService>,
    date: String,
    country_code: String,
    scope: HolidayScope,
) -> Result<(), CommandError> {
    service
        .delete_holiday(&date, &country_code, scope)
        .map_err(CommandError::from)?;
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(())
}

#[tauri::command]
pub fn get_local_ai_config(
    service: State<'_, SharedService>,
) -> Result<LocalAiConfig, CommandError> {
    service.get_local_ai_config().map_err(CommandError::from)
}

#[tauri::command]
pub fn save_local_ai_config(
    service: State<'_, SharedService>,
    config: LocalAiConfig,
) -> Result<LocalAiConfig, CommandError> {
    service
        .save_local_ai_config(config)
        .map_err(CommandError::from)
}

#[tauri::command]
pub async fn check_local_ai_health(
    service: State<'_, SharedService>,
) -> Result<LocalAiHealth, CommandError> {
    service
        .check_local_ai_health()
        .await
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn list_ai_skills(
    service: State<'_, SharedService>,
) -> Result<Vec<AiAgentSkill>, CommandError> {
    service.list_ai_skills().map_err(CommandError::from)
}

#[tauri::command]
pub fn save_ai_skill(
    service: State<'_, SharedService>,
    skill: AiAgentSkill,
) -> Result<AiAgentSkill, CommandError> {
    service.save_ai_skill(skill).map_err(CommandError::from)
}

#[tauri::command]
pub fn delete_ai_skill(service: State<'_, SharedService>, id: String) -> Result<(), CommandError> {
    service.delete_ai_skill(&id).map_err(CommandError::from)
}

#[tauri::command]
pub async fn rebalance_day(
    app: AppHandle,
    service: State<'_, SharedService>,
    workday_date: String,
) -> Result<RebalanceResult, CommandError> {
    let result = service
        .rebalance_day(&workday_date)
        .await
        .map_err(CommandError::from)?;
    emit_schedule_updated(&app, &workday_date);
    Ok(result)
}

#[tauri::command]
pub fn connect_pat_account(
    app: AppHandle,
    service: State<'_, SharedService>,
    input: ConnectPatInput,
) -> Result<AccountDto, CommandError> {
    let account = service
        .connect_pat_account(input)
        .map_err(CommandError::from)?;
    emit_sync_status(
        &app,
        &SyncStatusEvent {
            account_id: account.id.clone(),
            status: "ok".to_string(),
            message: None,
        },
    );
    Ok(account)
}

#[tauri::command]
pub fn set_account_write_enabled(
    service: State<'_, SharedService>,
    account_id: String,
    enabled: bool,
) -> Result<AccountDto, CommandError> {
    service
        .set_account_write_enabled(&account_id, enabled)
        .map_err(CommandError::from)
}

#[tauri::command]
pub async fn create_external_event(
    app: AppHandle,
    service: State<'_, SharedService>,
    draft: ExternalCalendarEventDraft,
) -> Result<CalendarSlotDto, CommandError> {
    let workday_date = draft.workday_date.clone();
    let slot = service
        .create_external_event(draft)
        .await
        .map_err(CommandError::from)?;
    emit_schedule_updated(&app, &workday_date);
    Ok(slot)
}

#[tauri::command]
pub async fn respond_to_calendar_event(
    app: AppHandle,
    service: State<'_, SharedService>,
    input: RsvpCalendarInput,
) -> Result<RsvpCalendarResultDto, CommandError> {
    let result = service
        .respond_to_calendar_event(input)
        .await
        .map_err(CommandError::from)?;
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(result)
}

#[tauri::command]
pub async fn sync_demands(
    service: State<'_, SharedService>,
) -> Result<Vec<DemandItemDto>, CommandError> {
    service.sync_demands().await.map_err(CommandError::from)
}

#[tauri::command]
pub fn list_demand_queue(
    service: State<'_, SharedService>,
    include_done: Option<bool>,
) -> Result<Vec<DemandItemDto>, CommandError> {
    service
        .list_demand_queue(include_done.unwrap_or(false))
        .map_err(CommandError::from)
}

#[tauri::command]
pub async fn draft_demand_replies(
    service: State<'_, SharedService>,
    demand_id: String,
) -> Result<DemandReplyDraftsDto, CommandError> {
    service
        .draft_demand_replies(&demand_id)
        .await
        .map_err(CommandError::from)
}

#[tauri::command]
pub async fn send_demand_reply(
    service: State<'_, SharedService>,
    demand_id: String,
    text: String,
) -> Result<DeliveryResultDto, CommandError> {
    service
        .send_demand_reply(&demand_id, &text)
        .await
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn update_demand_status(
    service: State<'_, SharedService>,
    demand_id: String,
    status: DemandStatus,
) -> Result<DemandItemDto, CommandError> {
    service
        .update_demand_status(&demand_id, status)
        .map_err(CommandError::from)
}

#[tauri::command]
pub async fn sync_tasks(
    service: State<'_, SharedService>,
) -> Result<Vec<TaskItemDto>, CommandError> {
    service.sync_tasks().await.map_err(CommandError::from)
}

#[tauri::command]
pub fn list_tasks(service: State<'_, SharedService>) -> Result<Vec<TaskItemDto>, CommandError> {
    service.list_tasks().map_err(CommandError::from)
}

#[tauri::command]
pub fn auto_correlate_tasks(
    service: State<'_, SharedService>,
) -> Result<Vec<TaskCorrelationDto>, CommandError> {
    service.auto_correlate_tasks().map_err(CommandError::from)
}

#[tauri::command]
pub fn link_task_correlation(
    service: State<'_, SharedService>,
    source_task_id: String,
    target_task_id: String,
) -> Result<TaskCorrelationDto, CommandError> {
    service
        .link_task_correlation(&source_task_id, &target_task_id)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn unlink_task_correlation(
    service: State<'_, SharedService>,
    source_task_id: String,
    target_task_id: String,
) -> Result<(), CommandError> {
    service
        .unlink_task_correlation(&source_task_id, &target_task_id)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn bind_task_to_block(
    app: AppHandle,
    service: State<'_, SharedService>,
    block_id: String,
    task_id: Option<String>,
) -> Result<Vec<ScheduleBlockDto>, CommandError> {
    let blocks = service
        .bind_task_to_block(&block_id, task_id.as_deref())
        .map_err(CommandError::from)?;
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    if let Ok(state) = service.get_bootstrap_state() {
        emit_timer_tick(&app, &TimerTickEvent::from(&state.timer));
    }
    Ok(blocks)
}

#[tauri::command]
pub async fn triage_tasks_ai(
    service: State<'_, SharedService>,
) -> Result<TaskTriageResultDto, CommandError> {
    service.triage_tasks_ai().await.map_err(CommandError::from)
}

#[tauri::command]
pub fn adjust_timecard(
    app: AppHandle,
    service: State<'_, SharedService>,
    input: AdjustTimecardInput,
) -> Result<WorkdaySessionDto, CommandError> {
    let session = service.adjust_timecard(input).map_err(CommandError::from)?;
    emit_timecard_updated(
        &app,
        &TimecardUpdatedEvent {
            workday_date: session.workday_date.clone(),
            balance_min: session.balance_min,
            lunch_delta_min: session.lunch_delta_min,
        },
    );
    emit_schedule_updated(&app, &session.workday_date);
    Ok(session)
}

#[tauri::command]
pub fn list_time_off(
    service: State<'_, SharedService>,
) -> Result<Vec<TimeOffEntryDto>, CommandError> {
    service.list_time_off().map_err(CommandError::from)
}

#[tauri::command]
pub fn save_time_off(
    app: AppHandle,
    service: State<'_, SharedService>,
    input: SaveTimeOffInput,
) -> Result<TimeOffEntryDto, CommandError> {
    let entry = service.save_time_off(input).map_err(CommandError::from)?;
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(entry)
}

#[tauri::command]
pub fn delete_time_off(
    app: AppHandle,
    service: State<'_, SharedService>,
    id: String,
) -> Result<(), CommandError> {
    service.delete_time_off(&id).map_err(CommandError::from)?;
    let today = service.clock().today_date();
    emit_schedule_updated(&app, &today);
    Ok(())
}

#[tauri::command]
pub async fn check_for_updates(
    service: State<'_, SharedService>,
) -> Result<UpdateCheckResultDto, CommandError> {
    service
        .check_for_updates()
        .await
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn get_day_overview(
    service: State<'_, SharedService>,
    workday_date: String,
) -> Result<DayOverviewDto, CommandError> {
    service
        .get_day_overview(&workday_date)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn get_workday_map(
    service: State<'_, SharedService>,
    year_month: String,
) -> Result<WorkdayMap, CommandError> {
    service
        .get_workday_map(&year_month)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn set_tracking_start_date(
    service: State<'_, SharedService>,
    date: Option<String>,
) -> Result<WorkdayMap, CommandError> {
    service
        .set_tracking_start_date(date)
        .map_err(CommandError::from)
}

#[tauri::command]
pub fn get_global_shortcuts(
    service: State<'_, SharedService>,
) -> Result<Vec<GlobalShortcutItemDto>, CommandError> {
    service.get_global_shortcuts().map_err(CommandError::from)
}

#[tauri::command]
pub fn save_global_shortcuts(
    app: AppHandle,
    service: State<'_, SharedService>,
    shortcuts: Vec<GlobalShortcutItemDto>,
) -> Result<Vec<GlobalShortcutItemDto>, CommandError> {
    let saved = service
        .save_global_shortcuts(shortcuts)
        .map_err(CommandError::from)?;
    apply_global_shortcuts(&app, &saved);
    Ok(saved)
}
