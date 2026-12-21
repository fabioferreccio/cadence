pub mod dnd;
pub mod error;
pub mod scheduler;
pub mod settings;
pub mod timecard;
pub mod timer;
pub mod window_bounds;

#[cfg(test)]
mod tests;

pub use dnd::{compute_dnd_state, is_in_busy_meeting, should_suppress_alert, AlertTier, DndState};
pub use error::DomainError;
pub use scheduler::{
    build_deterministic_schedule, BlockSource, BlockStatus, BlockType, BoundaryHint, CalendarSlot,
    CalendarSlotStatus, RsvpStatus, ScheduleBlock, ScheduleResult,
};
pub use settings::{format_hh_mm, parse_hh_mm, Locale, ThemeMode, WorkdaySettings};
pub use timecard::{OvertimeLog, SleepGapResolution, TimecardPunch, WorkdaySession, WorkdayStatus};
pub use timer::{
    TickOutcome, TimerAction, TimerEngine, TimerRunState, TimerSnapshot, SLEEP_GAP_THRESHOLD_SECS,
};
pub use window_bounds::{clamp_widget_position, MonitorRect, WidgetBounds};
