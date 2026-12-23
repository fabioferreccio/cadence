use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use std::str::FromStr;

use crate::application::ports::RsvpChoice;
use crate::domain::{
    AiAgentSkill, BackupOvertimeItem, BackupSessionItem, BackupWellnessItem, BlockSource,
    BlockStatus, BlockType, CalendarSlot, CalendarSlotStatus, DemandReplyOption, DemandStatus,
    DemandUrgency, DndState, Holiday, HolidayScope, HolidaySource, ImportMode, LocalAiConfig,
    LocalAiHealth, LocalAiProviderKind, Locale, MonitorRect, OvertimeLog, PipelineStatus,
    RsvpStatus, ScheduleBlock, TaskProviderKind, TaskRankItem, TaskStatus, TaskType, ThemeMode,
    TimerRunState, TimerSnapshot, WellnessSnapshot, WidgetBounds, WorkdaySession, WorkdaySettings,
    WorkdayStatus,
};
use crate::infrastructure::db::{
    AccountRecord, AiSkillRecord, CalendarSlotRecord, DemandItemRecord, HolidayRecord,
    LocalAiSettingsRecord, OvertimeLogRecord, ScheduleBlockRecord, SettingsRecord,
    TaskCorrelationRecord, TaskItemRecord, TimeOffEntryRecord, WellnessDailyLogRecord,
    WorkdaySessionRecord,
};

pub fn fmt_utc_iso(dt: DateTime<Utc>) -> String {
    dt.format("%Y-%m-%dT%H:%M:%SZ").to_string()
}

pub fn parse_utc_iso(value: &str) -> Option<DateTime<Utc>> {
    DateTime::parse_from_rfc3339(value)
        .ok()
        .map(|dt| dt.with_timezone(&Utc))
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AccountProvider {
    GoogleCalendar,
    Outlook,
    Ics,
    Slack,
    Gitlab,
    Github,
    Clickup,
}

impl AccountProvider {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::GoogleCalendar => "google_calendar",
            Self::Outlook => "outlook",
            Self::Ics => "ics",
            Self::Slack => "slack",
            Self::Gitlab => "gitlab",
            Self::Github => "github",
            Self::Clickup => "clickup",
        }
    }

    pub fn from_db(s: &str) -> Self {
        match s {
            "google_calendar" => Self::GoogleCalendar,
            "outlook" => Self::Outlook,
            "ics" => Self::Ics,
            "slack" => Self::Slack,
            "gitlab" => Self::Gitlab,
            "github" => Self::Github,
            "clickup" => Self::Clickup,
            _ => Self::Ics,
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AccountAuthStatus {
    Connected,
    Expired,
    Error,
    Disabled,
}

impl AccountAuthStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Connected => "connected",
            Self::Expired => "expired",
            Self::Error => "error",
            Self::Disabled => "disabled",
        }
    }

    pub fn from_db(s: &str) -> Self {
        match s {
            "connected" => Self::Connected,
            "expired" => Self::Expired,
            "error" => Self::Error,
            "disabled" => Self::Disabled,
            _ => Self::Error,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AccountDto {
    pub id: String,
    pub provider: AccountProvider,
    pub label: String,
    pub base_url: Option<String>,
    pub auth_status: AccountAuthStatus,
    pub is_enabled: bool,
    pub last_synced_at: Option<String>,
    pub write_enabled: bool,
}

impl AccountDto {
    pub fn from_record(r: AccountRecord, write_enabled: bool) -> Self {
        Self {
            id: r.id,
            provider: AccountProvider::from_db(&r.provider),
            label: r.label,
            base_url: r.base_url,
            auth_status: AccountAuthStatus::from_db(&r.auth_status),
            is_enabled: r.is_enabled,
            last_synced_at: r.last_synced_at,
            write_enabled,
        }
    }
}

impl From<AccountRecord> for AccountDto {
    fn from(r: AccountRecord) -> Self {
        Self::from_record(r, false)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct CalendarSlotDto {
    pub id: String,
    pub account_id: String,
    pub external_id: String,
    pub title: String,
    pub start_at: String,
    pub end_at: String,
    pub status: CalendarSlotStatus,
    pub rsvp_status: RsvpStatus,
    pub hidden_locally: bool,
}

impl From<&CalendarSlot> for CalendarSlotDto {
    fn from(s: &CalendarSlot) -> Self {
        Self {
            id: s.id.clone(),
            account_id: s.account_id.clone(),
            external_id: s.external_id.clone(),
            title: s.title.clone(),
            start_at: fmt_utc_iso(s.start_at),
            end_at: fmt_utc_iso(s.end_at),
            status: s.status,
            rsvp_status: s.rsvp_status,
            hidden_locally: s.hidden_locally,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScheduleBlockDto {
    pub id: String,
    pub workday_date: String,
    pub title: String,
    pub block_type: BlockType,
    pub task_id: Option<String>,
    pub calendar_slot_id: Option<String>,
    pub start_at: String,
    pub end_at: String,
    pub status: BlockStatus,
    pub source: BlockSource,
}

impl From<&ScheduleBlock> for ScheduleBlockDto {
    fn from(b: &ScheduleBlock) -> Self {
        Self {
            id: b.id.clone(),
            workday_date: b.workday_date.clone(),
            title: b.title.clone(),
            block_type: b.block_type,
            task_id: b.task_id.clone(),
            calendar_slot_id: b.calendar_slot_id.clone(),
            start_at: fmt_utc_iso(b.start_at),
            end_at: fmt_utc_iso(b.end_at),
            status: b.status,
            source: b.source,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WorkdaySessionDto {
    pub workday_date: String,
    pub status: WorkdayStatus,
    pub clock_in_at: Option<String>,
    pub lunch_out_at: Option<String>,
    pub lunch_in_at: Option<String>,
    pub clock_out_at: Option<String>,
    pub target_work_min: i64,
    pub actual_work_min: i64,
    pub lunch_delta_min: i64,
    pub sleep_gap_min: i64,
    pub balance_min: i64,
    pub expected_exit_at: Option<String>,
    pub lunch_actual_min: i64,
    pub overtime_authorized_min: i64,
    pub overtime_exceeds_cap: bool,
    pub adjustment_reason: Option<String>,
}

impl From<&WorkdaySession> for WorkdaySessionDto {
    fn from(s: &WorkdaySession) -> Self {
        Self {
            workday_date: s.workday_date.clone(),
            status: s.status,
            clock_in_at: s.clock_in_at.map(fmt_utc_iso),
            lunch_out_at: s.lunch_out_at.map(fmt_utc_iso),
            lunch_in_at: s.lunch_in_at.map(fmt_utc_iso),
            clock_out_at: s.clock_out_at.map(fmt_utc_iso),
            target_work_min: s.target_work_min,
            actual_work_min: s.actual_work_min,
            lunch_delta_min: s.lunch_delta_min,
            sleep_gap_min: s.sleep_gap_min,
            balance_min: s.balance_min,
            expected_exit_at: s.expected_exit_at.map(fmt_utc_iso),
            lunch_actual_min: s.lunch_actual_min,
            overtime_authorized_min: s.overtime_authorized_min,
            overtime_exceeds_cap: s.overtime_exceeds_cap,
            adjustment_reason: s.adjustment_reason.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WellnessDailyLogDto {
    pub workday_date: String,
    pub water_cups: i64,
    pub water_goal: i64,
    pub stretch_count: i64,
    pub stretch_goal: i64,
    pub pomodoros_done: i64,
}

impl From<WellnessDailyLogRecord> for WellnessDailyLogDto {
    fn from(r: WellnessDailyLogRecord) -> Self {
        Self {
            workday_date: r.workday_date,
            water_cups: r.water_cups,
            water_goal: r.water_goal,
            stretch_count: r.stretch_count,
            stretch_goal: r.stretch_goal,
            pomodoros_done: r.pomodoros_done,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct OvertimeLogDto {
    pub id: String,
    pub workday_date: String,
    pub started_at: String,
    pub ended_at: Option<String>,
    pub minutes_logged: i64,
    pub reason: Option<String>,
}

impl From<OvertimeLogRecord> for OvertimeLogDto {
    fn from(r: OvertimeLogRecord) -> Self {
        Self {
            id: r.id,
            workday_date: r.workday_date,
            started_at: r.started_at,
            ended_at: r.ended_at,
            minutes_logged: r.minutes_logged,
            reason: r.reason,
        }
    }
}

impl From<&OvertimeLog> for OvertimeLogRecord {
    fn from(l: &OvertimeLog) -> Self {
        Self {
            id: l.id.clone(),
            workday_date: l.workday_date.clone(),
            started_at: fmt_utc_iso(l.started_at),
            ended_at: l.ended_at.map(fmt_utc_iso),
            minutes_logged: l.minutes_logged,
            reason: l.reason.clone(),
        }
    }
}

pub type TimerSnapshotDto = TimerSnapshot;
pub type DndStateDto = DndState;
pub type MonitorRectDto = MonitorRect;
pub type WidgetBoundsDto = WidgetBounds;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct RuntimeMetricsDto {
    pub startup_ms: u64,
    pub idle_ram_mb: Option<f64>,
    pub app_version: String,
    pub release_channel: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct LocalEventDraft {
    pub workday_date: String,
    pub title: String,
    pub start_time: String,
    pub duration_min: i64,
    pub block_type: BlockType,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ConnectIcsInput {
    pub label: String,
    pub url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ConnectOAuthInput {
    pub provider: String,
    pub label: String,
    pub client_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct BootstrapState {
    pub workday_date: String,
    pub onboarding_completed: bool,
    pub settings: WorkdaySettings,
    pub session: WorkdaySessionDto,
    pub wellness: WellnessDailyLogDto,
    pub overtime_logs: Vec<OvertimeLogDto>,
    pub accounts: Vec<AccountDto>,
    pub calendar_slots: Vec<CalendarSlotDto>,
    pub blocks: Vec<ScheduleBlockDto>,
    pub timer: TimerSnapshotDto,
    pub dnd: DndStateDto,
    pub pending_sleep_gap: Option<SleepGapDetectedEvent>,
    pub metrics: RuntimeMetricsDto,
    pub is_holiday_today: bool,
    pub today_holiday_name: Option<String>,
    pub local_ai_config: LocalAiConfig,
    pub local_ai_health: LocalAiHealth,
    pub cumulative_balance_min: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct CustomHolidayInput {
    pub date: String,
    pub country_code: String,
    pub scope: HolidayScope,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RebalanceResult {
    pub source: String, // "local_ai" | "deterministic_fallback"
    pub rationale: String,
    pub blocks: Vec<ScheduleBlockDto>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct BackupImportResult {
    pub mode: ImportMode,
    pub restored_sections: Vec<String>,
    pub warnings: Vec<String>,
    pub state: BootstrapState,
}

pub fn holiday_from_record(r: HolidayRecord) -> Holiday {
    Holiday {
        date: r.date,
        country_code: r.country_code,
        scope: HolidayScope::from_str(&r.scope).unwrap_or(HolidayScope::National),
        name: r.name,
        source: HolidaySource::from_str(&r.source).unwrap_or(HolidaySource::Manual),
    }
}

pub fn holiday_to_record(h: &Holiday) -> HolidayRecord {
    HolidayRecord {
        date: h.date.clone(),
        country_code: h.country_code.to_ascii_uppercase(),
        scope: h.scope.as_str().to_string(),
        name: h.name.clone(),
        source: h.source.as_str().to_string(),
    }
}

pub fn skill_from_record(r: AiSkillRecord) -> AiAgentSkill {
    AiAgentSkill {
        id: r.id,
        name: r.name,
        file_name: r.file_name,
        model_override: r.model_override,
        temperature: r.temperature,
        system_prompt: r.system_prompt,
        is_enabled: r.is_enabled,
        updated_at: r.updated_at,
    }
}

pub fn skill_to_record(s: &AiAgentSkill) -> AiSkillRecord {
    AiSkillRecord {
        id: s.id.clone(),
        name: s.name.clone(),
        file_name: s.file_name.clone(),
        model_override: s.model_override.clone(),
        temperature: s.temperature,
        system_prompt: s.system_prompt.clone(),
        is_enabled: s.is_enabled,
        updated_at: s.updated_at.clone(),
    }
}

pub fn local_ai_config_from_record(r: LocalAiSettingsRecord) -> LocalAiConfig {
    LocalAiConfig {
        enabled: r.enabled,
        provider: LocalAiProviderKind::from_str(&r.provider).unwrap_or(LocalAiProviderKind::Ollama),
        base_url: r.base_url,
        model: r.model,
        updated_at: r.updated_at,
    }
}

pub fn local_ai_config_to_record(c: &LocalAiConfig) -> LocalAiSettingsRecord {
    LocalAiSettingsRecord {
        enabled: c.enabled,
        provider: c.provider.as_str().to_string(),
        base_url: c.base_url.trim_end_matches('/').to_string(),
        model: c.model.trim().to_string(),
        updated_at: c.updated_at.clone(),
    }
}

pub fn wellness_snapshot_from_record(r: &WellnessDailyLogRecord) -> WellnessSnapshot {
    WellnessSnapshot {
        workday_date: r.workday_date.clone(),
        water_cups: r.water_cups,
        water_goal: r.water_goal,
        stretch_count: r.stretch_count,
        stretch_goal: r.stretch_goal,
        pomodoros_done: r.pomodoros_done,
    }
}

pub fn backup_session_from_record(r: WorkdaySessionRecord) -> BackupSessionItem {
    BackupSessionItem {
        workday_date: r.workday_date,
        status: r.status,
        clock_in_at: r.clock_in_at,
        lunch_out_at: r.lunch_out_at,
        lunch_in_at: r.lunch_in_at,
        clock_out_at: r.clock_out_at,
        target_work_min: r.target_work_min,
        actual_work_min: r.actual_work_min,
        lunch_delta_min: r.lunch_delta_min,
        sleep_gap_min: r.sleep_gap_min,
        balance_min: r.balance_min,
        adjustment_reason: r.adjustment_reason,
    }
}

pub fn backup_session_to_record(s: &BackupSessionItem) -> WorkdaySessionRecord {
    WorkdaySessionRecord {
        workday_date: s.workday_date.clone(),
        status: s.status.clone(),
        clock_in_at: s.clock_in_at.clone(),
        lunch_out_at: s.lunch_out_at.clone(),
        lunch_in_at: s.lunch_in_at.clone(),
        clock_out_at: s.clock_out_at.clone(),
        target_work_min: s.target_work_min,
        actual_work_min: s.actual_work_min,
        lunch_delta_min: s.lunch_delta_min,
        sleep_gap_min: s.sleep_gap_min,
        balance_min: s.balance_min,
        adjustment_reason: s.adjustment_reason.clone(),
    }
}

pub fn backup_wellness_from_record(r: WellnessDailyLogRecord) -> BackupWellnessItem {
    BackupWellnessItem {
        workday_date: r.workday_date,
        water_cups: r.water_cups,
        water_goal: r.water_goal,
        stretch_count: r.stretch_count,
        stretch_goal: r.stretch_goal,
        pomodoros_done: r.pomodoros_done,
    }
}

pub fn backup_wellness_to_record(w: &BackupWellnessItem) -> WellnessDailyLogRecord {
    WellnessDailyLogRecord {
        workday_date: w.workday_date.clone(),
        water_cups: w.water_cups,
        water_goal: w.water_goal,
        stretch_count: w.stretch_count,
        stretch_goal: w.stretch_goal,
        pomodoros_done: w.pomodoros_done,
    }
}

pub fn backup_overtime_from_record(r: OvertimeLogRecord) -> BackupOvertimeItem {
    BackupOvertimeItem {
        id: r.id,
        workday_date: r.workday_date,
        started_at: r.started_at,
        ended_at: r.ended_at,
        minutes_logged: r.minutes_logged,
        reason: r.reason,
    }
}

pub fn backup_overtime_to_record(o: &BackupOvertimeItem) -> OvertimeLogRecord {
    OvertimeLogRecord {
        id: o.id.clone(),
        workday_date: o.workday_date.clone(),
        started_at: o.started_at.clone(),
        ended_at: o.ended_at.clone(),
        minutes_logged: o.minutes_logged,
        reason: o.reason.clone(),
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TimerTickEvent {
    pub state: TimerRunState,
    pub remaining_sec: u64,
    pub active_block_id: Option<String>,
    pub active_block_title: Option<String>,
    pub active_block_type: Option<BlockType>,
    pub total_sec: u64,
    pub next_hint: Option<String>,
}

impl From<&TimerSnapshot> for TimerTickEvent {
    fn from(s: &TimerSnapshot) -> Self {
        Self {
            state: s.state,
            remaining_sec: s.remaining_sec,
            active_block_id: s.active_block_id.clone(),
            active_block_title: s.active_block_title.clone(),
            active_block_type: s.active_block_type,
            total_sec: s.total_sec,
            next_hint: s.next_hint.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScheduleUpdatedEvent {
    pub workday_date: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TimecardUpdatedEvent {
    pub workday_date: String,
    pub balance_min: i64,
    pub lunch_delta_min: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SyncStatusEvent {
    pub account_id: String,
    pub status: String,
    pub message: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SleepGapDetectedEvent {
    pub gap_min: i64,
    pub slept_at_utc: String,
    pub woke_at_utc: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct BlockCompletedEvent {
    pub block_id: Option<String>,
    pub block_type: Option<BlockType>,
    pub completed_title: String,
    pub next_title: Option<String>,
}

pub fn settings_from_record(r: SettingsRecord) -> WorkdaySettings {
    WorkdaySettings {
        start_time: r.start_time,
        end_time: r.end_time,
        workdays_csv: r.workdays_csv,
        max_overtime_min: r.max_overtime_min,
        country_code: r.country_code,
        pomodoro_min: r.pomodoro_min,
        short_break_min: r.short_break_min,
        long_break_min: r.long_break_min,
        cycles_before_long: r.cycles_before_long,
        water_goal_cups: r.water_goal_cups,
        water_cup_ml: r.water_cup_ml,
        stretch_goal_count: r.stretch_goal_count,
        stretch_interval_min: r.stretch_interval_min,
        bundle_micro_breaks: r.bundle_micro_breaks,
        coffee_time: r.coffee_time,
        coffee_enabled: r.coffee_enabled,
        lunch_time: r.lunch_time,
        lunch_duration_min: r.lunch_duration_min,
        lunch_tolerance_min: r.lunch_tolerance_min,
        snack_time: r.snack_time,
        snack_enabled: r.snack_enabled,
        auto_dnd_meetings: r.auto_dnd_meetings,
        tier3_break_overlay: r.tier3_break_overlay,
        widget_fade_idle: r.widget_fade_idle,
        theme: ThemeMode::from_str(&r.theme).unwrap_or(ThemeMode::System),
        locale: Locale::from_str(&r.locale).unwrap_or(Locale::PtBr),
        auto_orchestrate_workday: r.auto_orchestrate_workday,
    }
}

pub fn settings_to_record(s: &WorkdaySettings) -> SettingsRecord {
    SettingsRecord {
        start_time: s.start_time.clone(),
        end_time: s.end_time.clone(),
        workdays_csv: s.workdays_csv.clone(),
        max_overtime_min: s.max_overtime_min,
        country_code: s.country_code.clone(),
        pomodoro_min: s.pomodoro_min,
        short_break_min: s.short_break_min,
        long_break_min: s.long_break_min,
        cycles_before_long: s.cycles_before_long,
        water_goal_cups: s.water_goal_cups,
        water_cup_ml: s.water_cup_ml,
        stretch_goal_count: s.stretch_goal_count,
        stretch_interval_min: s.stretch_interval_min,
        bundle_micro_breaks: s.bundle_micro_breaks,
        coffee_time: s.coffee_time.clone(),
        coffee_enabled: s.coffee_enabled,
        lunch_time: s.lunch_time.clone(),
        lunch_duration_min: s.lunch_duration_min,
        lunch_tolerance_min: s.lunch_tolerance_min,
        snack_time: s.snack_time.clone(),
        snack_enabled: s.snack_enabled,
        auto_dnd_meetings: s.auto_dnd_meetings,
        tier3_break_overlay: s.tier3_break_overlay,
        widget_fade_idle: s.widget_fade_idle,
        theme: s.theme.as_str().to_string(),
        locale: s.locale.as_str().to_string(),
        auto_orchestrate_workday: s.auto_orchestrate_workday,
    }
}

pub fn session_from_record(
    r: WorkdaySessionRecord,
    settings: &WorkdaySettings,
    overtime_authorized_min: i64,
) -> WorkdaySession {
    let from_delta = (settings.lunch_duration_min + r.lunch_delta_min).max(0);
    let lunch_actual_min = if r.lunch_out_at.is_some() && r.lunch_in_at.is_some() {
        let out_dt = r.lunch_out_at.as_deref().and_then(parse_utc_iso);
        let in_dt = r.lunch_in_at.as_deref().and_then(parse_utc_iso);
        match (out_dt, in_dt) {
            (Some(o), Some(i)) => (i - o).num_minutes().max(0).max(from_delta),
            _ => from_delta,
        }
    } else if r.lunch_delta_min != 0 {
        from_delta
    } else {
        0
    };

    let mut session = WorkdaySession {
        workday_date: r.workday_date,
        status: WorkdayStatus::from_str(&r.status).unwrap_or(WorkdayStatus::NotStarted),
        clock_in_at: r.clock_in_at.as_deref().and_then(parse_utc_iso),
        lunch_out_at: r.lunch_out_at.as_deref().and_then(parse_utc_iso),
        lunch_in_at: r.lunch_in_at.as_deref().and_then(parse_utc_iso),
        clock_out_at: r.clock_out_at.as_deref().and_then(parse_utc_iso),
        target_work_min: r.target_work_min,
        actual_work_min: r.actual_work_min,
        lunch_delta_min: r.lunch_delta_min,
        sleep_gap_min: r.sleep_gap_min,
        balance_min: r.balance_min,
        expected_exit_at: None,
        lunch_actual_min,
        overtime_authorized_min,
        overtime_exceeds_cap: overtime_authorized_min > settings.max_overtime_min,
        adjustment_reason: r.adjustment_reason,
    };
    session.recompute_expected_exit(settings);
    session
}

pub fn session_to_record(s: &WorkdaySession) -> WorkdaySessionRecord {
    WorkdaySessionRecord {
        workday_date: s.workday_date.clone(),
        status: s.status.as_str().to_string(),
        clock_in_at: s.clock_in_at.map(fmt_utc_iso),
        lunch_out_at: s.lunch_out_at.map(fmt_utc_iso),
        lunch_in_at: s.lunch_in_at.map(fmt_utc_iso),
        clock_out_at: s.clock_out_at.map(fmt_utc_iso),
        target_work_min: s.target_work_min,
        actual_work_min: s.actual_work_min,
        lunch_delta_min: s.lunch_delta_min,
        sleep_gap_min: s.sleep_gap_min,
        balance_min: s.balance_min,
        adjustment_reason: s.adjustment_reason.clone(),
    }
}

pub fn slot_from_record(r: CalendarSlotRecord) -> Option<CalendarSlot> {
    Some(CalendarSlot {
        id: r.id,
        account_id: r.account_id,
        external_id: r.external_id,
        title: r.title,
        start_at: parse_utc_iso(&r.start_at)?,
        end_at: parse_utc_iso(&r.end_at)?,
        status: CalendarSlotStatus::from_str(&r.status).unwrap_or(CalendarSlotStatus::Busy),
        rsvp_status: RsvpStatus::from_str(&r.rsvp_status).unwrap_or(RsvpStatus::None),
        hidden_locally: r.hidden_locally,
    })
}

pub fn block_from_record(r: ScheduleBlockRecord) -> Option<ScheduleBlock> {
    Some(ScheduleBlock {
        id: r.id,
        workday_date: r.workday_date,
        title: r.title,
        block_type: BlockType::from_str(&r.block_type).unwrap_or(BlockType::Pomodoro),
        task_id: r.task_id,
        calendar_slot_id: r.calendar_slot_id,
        start_at: parse_utc_iso(&r.start_at)?,
        end_at: parse_utc_iso(&r.end_at)?,
        status: BlockStatus::from_str(&r.status).unwrap_or(BlockStatus::Planned),
        source: BlockSource::from_str(&r.source).unwrap_or(BlockSource::Deterministic),
    })
}

pub fn block_to_record(b: &ScheduleBlock) -> ScheduleBlockRecord {
    ScheduleBlockRecord {
        id: b.id.clone(),
        workday_date: b.workday_date.clone(),
        title: b.title.clone(),
        block_type: b.block_type.as_str().to_string(),
        task_id: b.task_id.clone(),
        calendar_slot_id: b.calendar_slot_id.clone(),
        start_at: fmt_utc_iso(b.start_at),
        end_at: fmt_utc_iso(b.end_at),
        status: b.status.as_str().to_string(),
        source: b.source.as_str().to_string(),
    }
}

pub fn release_channel_from_version(version: &str) -> &'static str {
    if version.contains("-alpha") {
        "alpha"
    } else if version.contains("-beta") {
        "beta"
    } else if version.contains("-rc") {
        "rc"
    } else {
        "official"
    }
}

// --- v0.3.0 Integration, Task & Demand DTOs ---

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ConnectPatInput {
    pub provider: String,
    pub label: String,
    pub base_url: Option<String>,
    pub token: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ExternalCalendarEventDraft {
    pub account_id: String,
    pub workday_date: String,
    pub title: String,
    pub start_time: String,
    pub duration_min: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RsvpCalendarInput {
    pub slot_id: String,
    pub rsvp: RsvpChoice,
    pub notify_organizer: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct RsvpCalendarResultDto {
    pub slot_id: String,
    pub rsvp_status: RsvpStatus,
    pub notified_organizer: bool,
    pub external_synced: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TaskItemDto {
    pub id: String,
    pub account_id: String,
    pub provider: TaskProviderKind,
    pub external_id: String,
    pub task_type: TaskType,
    pub title: String,
    pub url: String,
    pub pipeline_status: Option<PipelineStatus>,
    pub priority: Option<String>,
    pub due_at: Option<String>,
    pub status: TaskStatus,
    pub synced_at: String,
    pub correlated_task_ids: Vec<String>,
}

impl TaskItemDto {
    pub fn from_record(r: TaskItemRecord, correlated_task_ids: Vec<String>) -> Self {
        Self {
            id: r.id,
            account_id: r.account_id,
            provider: TaskProviderKind::from_str(&r.provider).unwrap_or(TaskProviderKind::Github),
            external_id: r.external_id,
            task_type: TaskType::from_str(&r.task_type).unwrap_or(TaskType::Task),
            title: r.title,
            url: r.url,
            pipeline_status: r
                .pipeline_status
                .as_deref()
                .and_then(|s| PipelineStatus::from_str(s).ok()),
            priority: r.priority,
            due_at: r.due_at,
            status: TaskStatus::from_str(&r.status).unwrap_or(TaskStatus::Open),
            synced_at: r.synced_at,
            correlated_task_ids,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct TaskCorrelationDto {
    pub source_task_id: String,
    pub target_task_id: String,
    pub correlation_source: String,
    pub confidence: Option<f64>,
    pub created_at: String,
}

impl From<TaskCorrelationRecord> for TaskCorrelationDto {
    fn from(r: TaskCorrelationRecord) -> Self {
        Self {
            source_task_id: r.source_task_id,
            target_task_id: r.target_task_id,
            correlation_source: r.correlation_source,
            confidence: r.confidence,
            created_at: r.created_at,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TaskTriageResultDto {
    pub source: String, // "local_ai" | "deterministic_fallback"
    pub ranked: Vec<TaskRankItem>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DemandItemDto {
    pub id: String,
    pub account_id: String,
    pub external_id: String,
    pub channel_id: Option<String>,
    pub thread_ts: Option<String>,
    pub requester: String,
    pub channel_label: Option<String>,
    pub raw_preview: String,
    pub ai_summary: Option<String>,
    pub urgency_flag: DemandUrgency,
    pub received_at: String,
    pub status: DemandStatus,
    pub resolved_at: Option<String>,
}

impl From<DemandItemRecord> for DemandItemDto {
    fn from(r: DemandItemRecord) -> Self {
        Self {
            id: r.id,
            account_id: r.account_id,
            external_id: r.external_id,
            channel_id: r.channel_id,
            thread_ts: r.thread_ts,
            requester: r.requester,
            channel_label: r.channel_label,
            raw_preview: r.raw_preview,
            ai_summary: r.ai_summary,
            urgency_flag: DemandUrgency::from_str(&r.urgency_flag).unwrap_or(DemandUrgency::Normal),
            received_at: r.received_at,
            status: DemandStatus::from_str(&r.status).unwrap_or(DemandStatus::Queued),
            resolved_at: r.resolved_at,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DemandReplyDraftsDto {
    pub demand_id: String,
    pub source: String, // "local_ai" | "deterministic_fallback"
    pub options: Vec<DemandReplyOption>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DeliveryResultDto {
    pub demand_id: String,
    pub delivered: bool,
    pub message_ts: Option<String>,
}

// --- v0.4.0 Timecard Adjustment, Time-Off & Updater DTOs ---

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct AdjustTimecardInput {
    pub workday_date: String,
    pub clock_in: Option<String>,
    pub lunch_out: Option<String>,
    pub lunch_in: Option<String>,
    pub clock_out: Option<String>,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TimeOffEntryDto {
    pub id: String,
    pub kind: String,
    pub start_date: String,
    pub end_date: String,
    pub label: String,
    pub created_at: String,
}

impl From<TimeOffEntryRecord> for TimeOffEntryDto {
    fn from(r: TimeOffEntryRecord) -> Self {
        Self {
            id: r.id,
            kind: r.kind,
            start_date: r.start_date,
            end_date: r.end_date,
            label: r.label,
            created_at: r.created_at,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SaveTimeOffInput {
    pub id: Option<String>,
    pub kind: String,
    pub start_date: String,
    pub end_date: String,
    pub label: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct UpdateCheckResultDto {
    pub status: String, // "update_available" | "up_to_date" | "unavailable"
    pub current_version: String,
    pub latest_version: Option<String>,
    pub update_available: bool,
    pub release_url: Option<String>,
    pub release_notes: Option<String>,
}

// --- v0.5.0 Multi-Day Overview DTO ---

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DayOverviewDto {
    pub workday_date: String,
    pub is_today: bool,
    pub is_workday: bool,
    pub is_holiday: bool,
    pub holiday_name: Option<String>,
    pub time_off_kind: Option<String>,
    pub session: WorkdaySessionDto,
    pub calendar_slots: Vec<CalendarSlotDto>,
    pub blocks: Vec<ScheduleBlockDto>,
}

// --- v0.6.0 Configurable Global Shortcuts DTO ---

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct GlobalShortcutItemDto {
    pub id: String,
    pub label: String,
    pub accelerator: Option<String>,
    pub enabled: bool,
}
