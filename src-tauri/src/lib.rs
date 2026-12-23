pub mod application;
pub mod domain;
pub mod infrastructure;
pub mod presentation;

use std::sync::Arc;
use std::time::{Duration, Instant};

use tauri::Manager;
use tauri_plugin_notification::NotificationExt;

use crate::application::ports::SecretStore;
use crate::application::services::CadenceAppService;
use crate::infrastructure::adapters::{
    GoogleCalendarAdapter, IcsFeedAdapter, OsKeychainSecretStore, OutlookCalendarAdapter,
    PublicHolidayAdapter, SystemClock,
};
use crate::infrastructure::db::Database;
use crate::presentation::commands::{
    add_custom_holiday, adjust_timecard, apply_mini_widget_visibility, authorize_overtime,
    auto_correlate_tasks, bind_task_to_block, check_for_updates, check_local_ai_health,
    clamp_widget_bounds, complete_onboarding, connect_ics_account, connect_oauth_account,
    connect_pat_account, create_external_event, create_local_event, delete_ai_skill,
    delete_holiday, delete_schedule_block, delete_time_off, disconnect_account,
    draft_demand_replies, export_backup, export_report, get_bootstrap_state, get_daily_report,
    get_day_overview, get_global_shortcuts, get_local_ai_config, get_monthly_report,
    get_workday_map, hide_calendar_slot, import_backup, link_task_correlation, list_ai_skills,
    list_demand_queue, list_holidays, list_tasks, list_time_off, log_wellness, move_schedule_block,
    punch_timecard, rebalance_day, resolve_sleep_gap, respond_to_calendar_event, revoke_overtime,
    save_ai_skill, save_global_shortcuts, save_local_ai_config, save_settings, save_time_off,
    send_demand_reply, set_account_write_enabled, set_manual_dnd, set_mini_widget_visibility,
    set_tracking_start_date, sync_calendars, sync_demands, sync_holidays, sync_tasks, timer_action,
    triage_tasks_ai, unlink_task_correlation, update_demand_status, SharedService,
};
use crate::presentation::events::{
    emit_block_completed, emit_schedule_updated, emit_sleep_gap_detected, emit_sync_status,
    emit_timecard_updated, emit_timer_tick,
};
use crate::presentation::shortcuts::register_global_shortcuts;
use crate::presentation::tray::{setup_tray, update_tray_state};

pub fn run() {
    let startup_start = Instant::now();

    tauri::Builder::default()
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_global_shortcut::Builder::new().build())
        .setup(move |app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::path::PathBuf::from("."));
            let db_path = app_data_dir.join("cadence.db");
            let db = Database::open(&db_path)?;

            let clock = Arc::new(SystemClock::new());
            let secret_store: Arc<dyn SecretStore> = Arc::new(OsKeychainSecretStore::new());
            let ics_provider = Arc::new(IcsFeedAdapter::new());
            let google_provider = Arc::new(GoogleCalendarAdapter::new(secret_store.clone()));
            let outlook_provider = Arc::new(OutlookCalendarAdapter::new(secret_store.clone()));

            let startup_ms = startup_start.elapsed().as_millis() as u64;
            let holiday_provider = Arc::new(PublicHolidayAdapter::new());
            let app_service = CadenceAppService::new(
                db,
                clock,
                secret_store,
                ics_provider,
                google_provider,
                outlook_provider,
                startup_ms,
            )
            .map_err(|e| std::io::Error::other(e.sanitized_message()))?
            .with_holiday_provider(holiday_provider);
            let service: SharedService = Arc::new(app_service);

            // Manage state BEFORE showing the main window or seeding skills so
            // frontend IPC calls never hit `state not managed for field 'service'`.
            app.manage(service.clone());
            if let Some(main_win) = app.get_webview_window("main") {
                let _ = main_win.show();
            }

            service.seed_skills_to_home_dir();

            setup_tray(app.handle())?;
            register_global_shortcuts(app.handle());

            if let Ok(state) = service.get_bootstrap_state() {
                update_tray_state(app.handle(), &state.timer, &state.dnd);
            }

            // 1-second authoritative timer tick & Auto-DND evaluation loop.
            let tick_app = app.handle().clone();
            let tick_service = service.clone();
            tauri::async_runtime::spawn(async move {
                let mut interval = tokio::time::interval(Duration::from_secs(1));
                let mut last_hide_widget = false;
                loop {
                    interval.tick().await;
                    if let Ok(result) = tick_service.tick() {
                        if let Some(ev) = result.timer_event {
                            emit_timer_tick(&tick_app, &ev);
                        }
                        if let Some(gap) = result.sleep_gap_event {
                            emit_sleep_gap_detected(&tick_app, &gap);
                        }
                        if let Some(date) = result.schedule_updated_date {
                            emit_schedule_updated(&tick_app, &date);
                        }
                        if let Some(tc) = result.timecard_updated {
                            emit_timecard_updated(&tick_app, &tc);
                        }
                        if let Some(completed) = result.completed_block {
                            if !result.dnd.suppress_tier2_tier3 {
                                emit_block_completed(&tick_app, &completed);
                                let body = match completed.next_title.as_deref() {
                                    Some(next) => {
                                        format!(
                                            "{} concluído · A seguir: {}",
                                            completed.completed_title, next
                                        )
                                    }
                                    None => format!("{} concluído!", completed.completed_title),
                                };
                                let _ = tick_app
                                    .notification()
                                    .builder()
                                    .title("Cadence")
                                    .body(body)
                                    .show();
                            }
                        }
                        if result.dnd.hide_mini_widget && !last_hide_widget {
                            apply_mini_widget_visibility(&tick_app, false);
                        }
                        last_hide_widget = result.dnd.hide_mini_widget;
                        update_tray_state(&tick_app, &result.timer_snapshot, &result.dnd);
                    }
                }
            });

            // 15-minute background calendar sync loop.
            let sync_app = app.handle().clone();
            let sync_service = service;
            tauri::async_runtime::spawn(async move {
                let mut interval = tokio::time::interval(Duration::from_secs(15 * 60));
                // Skip immediate first tick so startup stays instant.
                interval.tick().await;
                loop {
                    interval.tick().await;
                    if let Ok(outcome) = sync_service.sync_calendars().await {
                        for ev in &outcome.events {
                            emit_sync_status(&sync_app, ev);
                        }
                        emit_schedule_updated(&sync_app, &outcome.workday_date);
                    }
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            // Ensure closing `main` (including OS/NSIS WM_CLOSE) exits the entire
            // process cleanly instead of leaving the hidden `mini-widget` alive.
            if window.label() == "main" {
                if let tauri::WindowEvent::CloseRequested { .. } = event {
                    window.app_handle().exit(0);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_bootstrap_state,
            save_settings,
            complete_onboarding,
            punch_timecard,
            authorize_overtime,
            revoke_overtime,
            log_wellness,
            timer_action,
            create_local_event,
            move_schedule_block,
            delete_schedule_block,
            hide_calendar_slot,
            set_manual_dnd,
            sync_calendars,
            connect_ics_account,
            connect_oauth_account,
            disconnect_account,
            resolve_sleep_gap,
            set_mini_widget_visibility,
            clamp_widget_bounds,
            get_daily_report,
            get_monthly_report,
            export_report,
            export_backup,
            import_backup,
            list_holidays,
            sync_holidays,
            add_custom_holiday,
            delete_holiday,
            get_local_ai_config,
            save_local_ai_config,
            check_local_ai_health,
            list_ai_skills,
            save_ai_skill,
            delete_ai_skill,
            rebalance_day,
            connect_pat_account,
            set_account_write_enabled,
            create_external_event,
            respond_to_calendar_event,
            sync_demands,
            list_demand_queue,
            draft_demand_replies,
            send_demand_reply,
            update_demand_status,
            sync_tasks,
            list_tasks,
            auto_correlate_tasks,
            link_task_correlation,
            unlink_task_correlation,
            bind_task_to_block,
            triage_tasks_ai,
            adjust_timecard,
            list_time_off,
            save_time_off,
            delete_time_off,
            check_for_updates,
            get_day_overview,
            get_workday_map,
            set_tracking_start_date,
            get_global_shortcuts,
            save_global_shortcuts,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Cadence");
}
