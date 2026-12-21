use tauri::image::Image;
use tauri::menu::{MenuBuilder, MenuItemBuilder, PredefinedMenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager};

use crate::application::dto::{DndStateDto, TimerSnapshotDto, TimerTickEvent};
use crate::domain::{BlockType, TimerAction, TimerRunState};
use crate::presentation::commands::{
    apply_mini_widget_visibility, toggle_main_window, SharedService,
};
use crate::presentation::events::{emit_schedule_updated, emit_sync_status, emit_timer_tick};

pub const TRAY_ID: &str = "cadence-tray";

const ICON_FOCUS: &[u8] = include_bytes!("../../icons/tray-focus.png");
const ICON_WELLNESS: &[u8] = include_bytes!("../../icons/tray-wellness.png");
const ICON_MEETING: &[u8] = include_bytes!("../../icons/tray-meeting.png");
const ICON_IDLE: &[u8] = include_bytes!("../../icons/tray-idle.png");

const MENU_TOGGLE_TIMER: &str = "tray_toggle_timer";
const MENU_SNOOZE_5: &str = "tray_snooze_5";
const MENU_LOG_WATER: &str = "tray_log_water";
const MENU_TOGGLE_WIDGET: &str = "tray_toggle_widget";
const MENU_TOGGLE_DND: &str = "tray_toggle_dnd";
const MENU_SYNC_NOW: &str = "tray_sync_now";
const MENU_OPEN_MAIN: &str = "tray_open_main";
const MENU_QUIT: &str = "tray_quit";

fn format_mm_ss(sec: u64) -> String {
    format!("{:02}:{:02}", sec / 60, sec % 60)
}

fn select_icon_bytes(timer: &TimerSnapshotDto, dnd: &DndStateDto) -> &'static [u8] {
    if dnd.active {
        return ICON_MEETING;
    }
    if timer.state != TimerRunState::Running {
        return ICON_IDLE;
    }
    match timer.active_block_type {
        Some(BlockType::Pomodoro) | Some(BlockType::Triage) => ICON_FOCUS,
        Some(BlockType::ShortBreak)
        | Some(BlockType::LongBreak)
        | Some(BlockType::Water)
        | Some(BlockType::Stretch)
        | Some(BlockType::Lunch)
        | Some(BlockType::Coffee)
        | Some(BlockType::Snack) => ICON_WELLNESS,
        Some(BlockType::Meeting) => ICON_MEETING,
        None => ICON_IDLE,
    }
}

pub fn format_tray_tooltip(timer: &TimerSnapshotDto, dnd: &DndStateDto) -> String {
    if dnd.active {
        return "Cadence · Meeting-Safe / DND Active".to_string();
    }
    let state_label = match timer.state {
        TimerRunState::Running => timer.active_block_title.as_deref().unwrap_or("Focus"),
        TimerRunState::Paused => "Paused",
        TimerRunState::Idle => "Idle",
    };
    let time_str = format_mm_ss(timer.remaining_sec);
    match timer.next_hint.as_deref() {
        Some(hint) => format!("{state_label}: {time_str} left | Next: {hint}"),
        None => format!("{state_label}: {time_str} left"),
    }
}

pub fn update_tray_state(app: &AppHandle, timer: &TimerSnapshotDto, dnd: &DndStateDto) {
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        let _ = tray.set_tooltip(Some(format_tray_tooltip(timer, dnd)));
        if let Ok(img) = Image::from_bytes(select_icon_bytes(timer, dnd)) {
            let _ = tray.set_icon(Some(img));
        }
    }
}

pub fn setup_tray(app: &AppHandle) -> tauri::Result<()> {
    let toggle_timer =
        MenuItemBuilder::with_id(MENU_TOGGLE_TIMER, "▶ Start / ⏸ Pause Pomodoro").build(app)?;
    let snooze =
        MenuItemBuilder::with_id(MENU_SNOOZE_5, "⏱ Snooze Current Transition (+5m)").build(app)?;
    let water = MenuItemBuilder::with_id(MENU_LOG_WATER, "💧 Quick Log: Drank Water").build(app)?;
    let widget = MenuItemBuilder::with_id(MENU_TOGGLE_WIDGET, "👁 Show / Hide Floating Mini-Widget")
        .build(app)?;
    let dnd = MenuItemBuilder::with_id(MENU_TOGGLE_DND, "🔕 Meeting-Safe / DND Mode").build(app)?;
    let sep = PredefinedMenuItem::separator(app)?;
    let sync = MenuItemBuilder::with_id(MENU_SYNC_NOW, "🔄 Sync Calendars Now").build(app)?;
    let open =
        MenuItemBuilder::with_id(MENU_OPEN_MAIN, "⚙ Open Dashboard / Preferences").build(app)?;
    let quit = MenuItemBuilder::with_id(MENU_QUIT, "❌ Quit").build(app)?;

    let menu = MenuBuilder::new(app)
        .items(&[
            &toggle_timer,
            &snooze,
            &water,
            &widget,
            &dnd,
            &sep,
            &sync,
            &open,
            &quit,
        ])
        .build()?;

    let icon = Image::from_bytes(ICON_IDLE)?;

    TrayIconBuilder::with_id(TRAY_ID)
        .icon(icon)
        .tooltip("Cadence · Ready")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                toggle_main_window(tray.app_handle());
            }
        })
        .on_menu_event(|app, event| {
            let service = app.state::<SharedService>().inner().clone();
            match event.id().as_ref() {
                MENU_TOGGLE_TIMER => {
                    if let Ok(state) = service.get_bootstrap_state() {
                        let action = if state.timer.state == TimerRunState::Running {
                            TimerAction::Pause
                        } else {
                            TimerAction::Start
                        };
                        if let Ok(snap) = service.timer_action(action, None) {
                            emit_timer_tick(app, &TimerTickEvent::from(&snap));
                            update_tray_state(app, &snap, &state.dnd);
                        }
                    }
                }
                MENU_SNOOZE_5 => {
                    if let Ok(snap) = service.timer_action(TimerAction::Snooze, Some(5)) {
                        emit_timer_tick(app, &TimerTickEvent::from(&snap));
                        if let Ok(dnd) = service.get_dnd_state() {
                            update_tray_state(app, &snap, &dnd);
                        }
                    }
                }
                MENU_LOG_WATER => {
                    let _ = service.log_wellness("water");
                    emit_schedule_updated(app, &service.clock().today_date());
                }
                MENU_TOGGLE_WIDGET => {
                    if let Some(win) = app.get_webview_window("mini-widget") {
                        let visible = win.is_visible().unwrap_or(false);
                        apply_mini_widget_visibility(app, !visible);
                    }
                }
                MENU_TOGGLE_DND => {
                    if let Ok(current) = service.get_dnd_state() {
                        if let Ok(next) = service.set_manual_dnd(!current.manual_enabled) {
                            if next.hide_mini_widget {
                                apply_mini_widget_visibility(app, false);
                            }
                            emit_schedule_updated(app, &service.clock().today_date());
                            if let Ok(state) = service.get_bootstrap_state() {
                                update_tray_state(app, &state.timer, &next);
                            }
                        }
                    }
                }
                MENU_SYNC_NOW => {
                    let app_handle = app.clone();
                    tauri::async_runtime::spawn(async move {
                        if let Ok(outcome) = service.sync_calendars().await {
                            for ev in &outcome.events {
                                emit_sync_status(&app_handle, ev);
                            }
                            emit_schedule_updated(&app_handle, &outcome.workday_date);
                        }
                    });
                }
                MENU_OPEN_MAIN => {
                    toggle_main_window(app);
                }
                MENU_QUIT => {
                    app.exit(0);
                }
                _ => {}
            }
        })
        .build(app)?;

    Ok(())
}
