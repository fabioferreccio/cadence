pub mod ai;
pub mod backup;
pub mod demands;
pub mod dnd;
pub mod error;
pub mod holidays;
pub mod reports;
pub mod scheduler;
pub mod settings;
pub mod tasks;
pub mod timecard;
pub mod timer;
pub mod updater;
pub mod window_bounds;

#[cfg(test)]
mod tests;

pub use ai::{
    build_default_skills, validate_loopback_url, validate_rebalance_decision,
    validate_skill_markdown, wrap_untrusted_input, AiAgentSkill, BuiltInSkillSpec, LocalAiConfig,
    LocalAiHealth, LocalAiProviderKind, RebalanceDisplacedBlock, RebalanceFreeSlot,
    RebalanceMeeting, RebalanceRequest, RebalanceResponse, RebalanceUpdate, BUILTIN_SKILLS,
};
pub use backup::{
    parse_and_validate_backup, plan_backup_import, BackupBundle, BackupOvertimeItem, BackupScope,
    BackupSessionItem, BackupWellnessItem, ExistingBackupState, ImportMode, PlannedBackupImport,
    BACKUP_APP_ID, BACKUP_SCHEMA_VERSION,
};
pub use demands::{
    build_slack_drafter_prompt, build_task_triager_prompt, compare_demands_fifo,
    draft_replies_deterministic, sort_demands_fifo, DemandReplyOption, DemandStatus, DemandUrgency,
    DomainDemand,
};
pub use dnd::{
    compute_dnd_state, compute_dnd_state_with_holiday, is_in_busy_meeting, should_suppress_alert,
    AlertTier, DndState,
};
pub use error::DomainError;
pub use holidays::{
    validate_country_code, validate_iso_date, validate_year_month, Holiday, HolidayScope,
    HolidaySource,
};
pub use reports::{
    build_daily_report, build_monthly_report, build_workday_map, compute_wellness_pct,
    export_daily_csv, export_daily_markdown, export_monthly_csv, export_monthly_markdown,
    neutralize_csv_cell, ActivityCategory, DailyActivityRow, DailyReport, MonthlyReport,
    MonthlyReportRow, ReportExportPayload, TimeOffRange, TimeSplit, WellnessSnapshot,
    WorkdayCellStatus, WorkdayMap, WorkdayMapDay,
};
pub use scheduler::{
    build_deterministic_schedule, BlockSource, BlockStatus, BlockType, BoundaryHint, CalendarSlot,
    CalendarSlotStatus, RsvpStatus, ScheduleBlock, ScheduleResult,
};
pub use settings::{
    format_hh_mm, parse_hh_mm, validate_workdays_csv, Locale, ThemeMode, WorkdaySettings,
};
pub use tasks::{
    correlate_tasks, rank_tasks_deterministic, CorrelationCandidate, DomainTask, PipelineStatus,
    TaskProviderKind, TaskRankItem, TaskStatus, TaskType,
};
pub use timecard::{OvertimeLog, SleepGapResolution, TimecardPunch, WorkdaySession, WorkdayStatus};
pub use timer::{
    TickOutcome, TimerAction, TimerEngine, TimerRunState, TimerSnapshot, SLEEP_GAP_THRESHOLD_SECS,
};
pub use updater::is_newer_version;
pub use window_bounds::{clamp_widget_position, MonitorRect, WidgetBounds};
