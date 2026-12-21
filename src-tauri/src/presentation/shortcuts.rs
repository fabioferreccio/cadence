use tauri::{AppHandle, Manager};
use tauri_plugin_global_shortcut::{Code, GlobalShortcutExt, Modifiers, Shortcut, ShortcutState};

use crate::application::dto::TimerTickEvent;
use crate::domain::{TimerAction, TimerRunState};
use crate::presentation::commands::{apply_mini_widget_visibility, SharedService};
use crate::presentation::events::{emit_schedule_updated, emit_timer_tick};
use crate::presentation::tray::update_tray_state;

/// Registers the 4 global shortcuts from `05-DESIGN-AND-UX.md`:
/// - `Ctrl+Alt+P`: Start / Pause active Pomodoro
/// - `Ctrl+Alt+W`: Show / Hide Floating Mini-Widget
/// - `Ctrl+Alt+D`: Toggle Meeting-Safe / DND Mode
/// - `Ctrl+Alt+L`: Quick-log 1 glass of water
///
/// Logs a warning on collision/OS rejection and never panics.
pub fn register_global_shortcuts(app: &AppHandle) {
    let mods = Modifiers::CONTROL | Modifiers::ALT;
    let shortcuts = [
        (Shortcut::new(Some(mods), Code::KeyP), "toggle_timer"),
        (Shortcut::new(Some(mods), Code::KeyW), "toggle_widget"),
        (Shortcut::new(Some(mods), Code::KeyD), "toggle_dnd"),
        (Shortcut::new(Some(mods), Code::KeyL), "log_water"),
    ];

    for (shortcut, action_name) in shortcuts {
        let name = action_name.to_string();
        let res = app
            .global_shortcut()
            .on_shortcut(shortcut, move |app, _sc, event| {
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
                    "log_water" => {
                        let _ = service.log_wellness("water");
                        emit_schedule_updated(app, &service.clock().today_date());
                    }
                    _ => {}
                }
            });
        if let Err(err) = res {
            eprintln!("cadence: warning — failed to register shortcut {action_name}: {err}");
        }
    }
}
