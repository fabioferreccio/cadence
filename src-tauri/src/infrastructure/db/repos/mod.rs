use chrono::Utc;

pub mod ai;
pub mod calendar;
pub mod holidays_time_off;
pub mod settings;
pub mod tasks_demands;
pub mod timecard;

pub(crate) fn now_utc_iso() -> String {
    Utc::now().format("%Y-%m-%dT%H:%M:%SZ").to_string()
}

pub use ai::{AiSkillRecord, AiSkillRepo, LocalAiSettingsRecord, LocalAiSettingsRepo};
pub use calendar::{
    AccountRecord, AccountRepo, CalendarSlotRecord, CalendarSlotRepo, ScheduleBlockRecord,
    ScheduleBlockRepo,
};
pub use holidays_time_off::{HolidayRecord, HolidayRepo, TimeOffEntryRecord, TimeOffRepo};
pub use settings::{SettingsRecord, SettingsRepo, UiPrefRepo};
pub use tasks_demands::{
    DemandItemRecord, DemandRepo, TaskCorrelationRecord, TaskItemRecord, TaskRepo,
};
pub use timecard::{OvertimeLogRecord, TimecardRepo, WellnessDailyLogRecord, WorkdaySessionRecord};
