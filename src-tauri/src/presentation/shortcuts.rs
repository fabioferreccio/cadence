use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{GlobalShortcutExt, ShortcutState};

use crate::application::dto::{GlobalShortcutItemDto, TimerTickEvent};
use crate::domain::{TimerAction, TimerRunState};
use crate::presentation::commands::{apply_mini_widget_visibility, SharedService};
use crate::presentation::events::{emit_schedule_updated, emit_timer_tick};
use crate::presentation::tray::update_tray_state;

/// Unregisters all existing global shortcuts and registers only enabled shortcuts
/// with non-empty accelerators. Ignores OS registration errors gracefully.
pub fn apply_global_shortcuts(app: &AppHandle, shortcuts: &[GlobalShortcutItemDto]) {
    let _ = app.global_shortcut().unregister_all();

    for item in shortcuts {
        if !item.enabled {
            continue;
        }
        let Some(acc) = item
            .accelerator
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        else {
            continue;
        };

        let name = item.id.clone();
        let res = app
            .global_shortcut()
            .on_shortcut(acc, move |app, _sc, event| {
                if event.state != ShortcutState::Pressed {
                    return;
                }
                let service = app.state::<SharedService>().inner().clone();
                match name.as_str() {
                    "toggle_timer" => {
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
                    "toggle_widget" => {
                        if let Some(win) = app.get_webview_window("mini-widget") {
                            let visible = win.is_visible().unwrap_or(false);
                            apply_mini_widget_visibility(app, !visible);
                        }
                    }
                    "toggle_dnd" => {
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
                    "quick_water" | "log_water" => {
                        let _ = service.log_wellness("water");
                        emit_schedule_updated(app, &service.clock().today_date());
                    }
                    _ => {}
                }
            });
        if let Err(err) = res {
            eprintln!(
                "cadence: warning — failed to register shortcut {} ({acc}): {err}",
                item.id
            );
        }
    }
}

/// Loads persisted (or default) global shortcuts and applies them on startup.
pub fn register_global_shortcuts(app: &AppHandle) {
    let service = app.state::<SharedService>().inner().clone();
    if let Ok(shortcuts) = service.get_global_shortcuts() {
        apply_global_shortcuts(app, &shortcuts);
    }
}
