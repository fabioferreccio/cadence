use crate::application::dto::{DndStateDto, TimerSnapshotDto};
use crate::application::error::AppError;
use crate::domain::{BlockType, TimerRunState};
use crate::presentation::error::CommandError;
use crate::presentation::tray::format_tray_tooltip;

#[test]
fn command_error_normalizes_and_redacts_secrets() {
    // Arrange
    let err = AppError::Provider("upstream failed with Bearer secret_tok_999".to_string());

    // Act
    let cmd_err = CommandError::from(err);

    // Assert
    assert_eq!(cmd_err.code, "PROVIDER_ERROR");
    assert!(!cmd_err.message.contains("secret_tok_999"));
    assert!(cmd_err.message.contains("[REDACTED]"));
}

#[test]
fn tray_tooltip_reflects_focus_and_dnd_states() {
    // Arrange
    let timer = TimerSnapshotDto {
        state: TimerRunState::Running,
        active_block_id: Some("pomo-1".to_string()),
        active_block_title: Some("Focus".to_string()),
        active_block_type: Some(BlockType::Pomodoro),
        remaining_sec: 1122, // 18:42
        total_sec: 1500,
        next_hint: Some("Water + Stretch".to_string()),
    };
    let dnd_off = DndStateDto {
        manual_enabled: false,
        in_busy_meeting: false,
        active: false,
        suppress_tier2_tier3: false,
        hide_mini_widget: false,
    };
    let dnd_on = DndStateDto {
        manual_enabled: true,
        in_busy_meeting: false,
        active: true,
        suppress_tier2_tier3: true,
        hide_mini_widget: true,
    };

    // Act
    let focus_tip = format_tray_tooltip(&timer, &dnd_off);
    let dnd_tip = format_tray_tooltip(&timer, &dnd_on);

    // Assert
    assert_eq!(focus_tip, "Focus: 18:42 left | Next: Water + Stretch");
    assert_eq!(dnd_tip, "Cadence · Meeting-Safe / DND Active");
}
