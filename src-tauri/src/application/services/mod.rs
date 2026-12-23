mod integrations;
mod reports;
mod schedule;
mod timecard;

use std::collections::{BTreeMap, HashSet};
use std::str::FromStr;
use std::sync::{Arc, Mutex};

use chrono::{DateTime, Datelike, Duration, NaiveDate, NaiveTime, TimeZone, Utc};
use serde_json::json;
use uuid::Uuid;

use crate::application::dto::{
    backup_overtime_from_record, backup_overtime_to_record, backup_session_from_record,
    backup_session_to_record, backup_wellness_from_record, backup_wellness_to_record,
    block_from_record, block_to_record, fmt_utc_iso, holiday_from_record, holiday_to_record,
    local_ai_config_from_record, local_ai_config_to_record, parse_utc_iso,
    release_channel_from_version, session_from_record, session_to_record, settings_from_record,
    settings_to_record, skill_from_record, skill_to_record, slot_from_record,
    wellness_snapshot_from_record, AccountAuthStatus, AccountDto, AccountProvider,
    AdjustTimecardInput, BackupImportResult, BlockCompletedEvent, BootstrapState, CalendarSlotDto,
    ConnectIcsInput, ConnectOAuthInput, ConnectPatInput, CustomHolidayInput, DayOverviewDto,
    DeliveryResultDto, DemandItemDto, DemandReplyDraftsDto, DndStateDto,
    ExternalCalendarEventDraft, GlobalShortcutItemDto, LocalEventDraft, MonitorRectDto,
    OvertimeLogDto, RebalanceResult, RsvpCalendarInput, RsvpCalendarResultDto, RuntimeMetricsDto,
    SaveTimeOffInput, ScheduleBlockDto, SleepGapDetectedEvent, SyncStatusEvent, TaskCorrelationDto,
    TaskItemDto, TaskTriageResultDto, TimeOffEntryDto, TimecardUpdatedEvent, TimerSnapshotDto,
    TimerTickEvent, UpdateCheckResultDto, WellnessDailyLogDto, WidgetBoundsDto, WorkdaySessionDto,
};
use crate::application::error::AppError;
use crate::application::ports::{
    CalendarProvider, ClockPort, ExternalEventDraft, HolidayProvider, LocalAIProvider,
    MessagingProvider, RsvpChoice, SecretStore, TaskProvider,
};
use crate::domain::{
    build_daily_report, build_default_skills, build_deterministic_schedule, build_monthly_report,
    build_slack_drafter_prompt, build_task_triager_prompt, build_workday_map,
    clamp_widget_position, compute_dnd_state_with_holiday, correlate_tasks,
    draft_replies_deterministic, export_daily_csv, export_daily_markdown, export_monthly_csv,
    export_monthly_markdown, format_hh_mm, is_in_busy_meeting, parse_and_validate_backup,
    parse_hh_mm, plan_backup_import, rank_tasks_deterministic, validate_country_code,
    validate_iso_date, validate_year_month, AiAgentSkill, BackupBundle, BackupScope, BlockSource,
    BlockStatus, BlockType, CalendarSlot, CalendarSlotStatus, DailyReport, DemandReplyOption,
    DemandStatus, DomainTask, ExistingBackupState, Holiday, HolidayScope, HolidaySource,
    ImportMode, LocalAiConfig, LocalAiHealth, MonthlyReport, PipelineStatus,
    RebalanceDisplacedBlock, RebalanceFreeSlot, RebalanceMeeting, RebalanceRequest,
    ReportExportPayload, RsvpStatus, ScheduleBlock, SleepGapResolution, TaskProviderKind,
    TaskRankItem, TaskStatus, TickOutcome, TimeOffRange, TimecardPunch, TimerAction, TimerEngine,
    TimerRunState, WorkdayMap, WorkdaySession, WorkdaySettings, WorkdayStatus, BACKUP_APP_ID,
    BACKUP_SCHEMA_VERSION,
};
use crate::infrastructure::adapters::{
    build_provider_from_config, check_latest_release, seed_skill_files_best_effort, ClickUpAdapter,
    GitHubAdapter, GitLabAdapter, LocalAiDecisionOutcome, LocalAiRouter, SlackAdapter,
};
use crate::infrastructure::db::{
    AccountRecord, AccountRepo, AiSkillRepo, CalendarSlotRecord, CalendarSlotRepo, Database,
    DemandItemRecord, DemandRepo, HolidayRepo, LocalAiSettingsRepo, OvertimeLogRecord,
    ScheduleBlockRecord, ScheduleBlockRepo, SettingsRepo, TaskCorrelationRecord, TaskItemRecord,
    TaskRepo, TimeOffEntryRecord, TimeOffRepo, TimecardRepo, UiPrefRepo, WellnessDailyLogRecord,
};

const PREF_ONBOARDING_COMPLETED: &str = "onboarding_completed";
const PREF_MANUAL_DND: &str = "manual_dnd";
const PREF_TRACKING_START_DATE: &str = "tracking_start_date";
const PREF_GLOBAL_SHORTCUTS_JSON: &str = "global_shortcuts_json";
const DND_CACHE_TTL_SECS: u64 = 15;

struct RuntimeState {
    timer: TimerEngine,
    manual_dnd: bool,
    pending_sleep_gap: Option<SleepGapDetectedEvent>,
    local_ai_health: LocalAiHealth,
    cached_dnd: Option<(u64, DndStateDto)>,
    last_live_minute: Option<i64>,
}

#[derive(Debug, Clone)]
pub struct ServiceTickResult {
    pub timer_event: Option<TimerTickEvent>,
    pub sleep_gap_event: Option<SleepGapDetectedEvent>,
    pub schedule_updated_date: Option<String>,
    pub timecard_updated: Option<TimecardUpdatedEvent>,
    pub completed_block: Option<BlockCompletedEvent>,
    pub dnd: DndStateDto,
    pub timer_snapshot: TimerSnapshotDto,
}

#[derive(Debug, Clone)]
pub struct SyncOutcome {
    pub accounts: Vec<AccountDto>,
    pub events: Vec<SyncStatusEvent>,
    pub workday_date: String,
}

struct UnconfiguredHolidayProvider;
impl HolidayProvider for UnconfiguredHolidayProvider {
    fn fetch_holidays<'a>(
        &'a self,
        _year: i32,
        _country_code: &'a str,
    ) -> crate::application::ports::BoxFuture<'a, Result<Vec<Holiday>, AppError>> {
        Box::pin(async {
            Err(AppError::Provider(
                "holiday provider not configured".to_string(),
            ))
        })
    }
}

pub struct CadenceAppService {
    settings_repo: SettingsRepo,
    timecard_repo: TimecardRepo,
    account_repo: AccountRepo,
    slot_repo: CalendarSlotRepo,
    block_repo: ScheduleBlockRepo,
    pref_repo: UiPrefRepo,
    holiday_repo: HolidayRepo,
    time_off_repo: TimeOffRepo,
    skill_repo: AiSkillRepo,
    local_ai_repo: LocalAiSettingsRepo,
    task_repo: TaskRepo,
    demand_repo: DemandRepo,
    clock: Arc<dyn ClockPort>,
    secret_store: Arc<dyn SecretStore>,
    ics_provider: Arc<dyn CalendarProvider>,
    google_provider: Arc<dyn CalendarProvider>,
    outlook_provider: Arc<dyn CalendarProvider>,
    holiday_provider: Arc<dyn HolidayProvider>,
    slack_provider: Arc<dyn MessagingProvider>,
    gitlab_provider: Arc<dyn TaskProvider>,
    github_provider: Arc<dyn TaskProvider>,
    clickup_provider: Arc<dyn TaskProvider>,
    local_ai_override: Option<Arc<dyn LocalAIProvider>>,
    local_ai_timeout: std::time::Duration,
    startup_ms: u64,
    runtime: Mutex<RuntimeState>,
}

impl CadenceAppService {
    pub fn new(
        db: Database,
        clock: Arc<dyn ClockPort>,
        secret_store: Arc<dyn SecretStore>,
        ics_provider: Arc<dyn CalendarProvider>,
        google_provider: Arc<dyn CalendarProvider>,
        outlook_provider: Arc<dyn CalendarProvider>,
        startup_ms: u64,
    ) -> Result<Self, AppError> {
        let pref_repo = UiPrefRepo::new(db.clone());
        let holiday_repo = HolidayRepo::new(db.clone());
        let time_off_repo = TimeOffRepo::new(db.clone());
        let skill_repo = AiSkillRepo::new(db.clone());
        let local_ai_repo = LocalAiSettingsRepo::new(db.clone());
        let task_repo = TaskRepo::new(db.clone());
        let demand_repo = DemandRepo::new(db.clone());
        let slack_provider: Arc<dyn MessagingProvider> =
            Arc::new(SlackAdapter::new(secret_store.clone()));
        let gitlab_provider: Arc<dyn TaskProvider> =
            Arc::new(GitLabAdapter::new(secret_store.clone()));
        let github_provider: Arc<dyn TaskProvider> =
            Arc::new(GitHubAdapter::new(secret_store.clone()));
        let clickup_provider: Arc<dyn TaskProvider> =
            Arc::new(ClickUpAdapter::new(secret_store.clone()));

        let manual_dnd = pref_repo
            .get(PREF_MANUAL_DND)?
            .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
            .unwrap_or(false);

        let initial_ai_cfg = local_ai_config_from_record(local_ai_repo.get()?);
        let initial_ai_health = if initial_ai_cfg.enabled {
            LocalAiHealth::deterministic("Not tested yet — Deterministic Mode active", None)
        } else {
            LocalAiHealth::deterministic("Deterministic Mode (Local AI disabled)", None)
        };

        let mut timer = TimerEngine::new();
        timer.seed_clock(clock.monotonic_secs(), clock.now_utc());

        let service = Self {
            settings_repo: SettingsRepo::new(db.clone()),
            timecard_repo: TimecardRepo::new(db.clone()),
            account_repo: AccountRepo::new(db.clone()),
            slot_repo: CalendarSlotRepo::new(db.clone()),
            block_repo: ScheduleBlockRepo::new(db),
            pref_repo,
            holiday_repo,
            time_off_repo,
            skill_repo,
            local_ai_repo,
            task_repo,
            demand_repo,
            clock,
            secret_store,
            ics_provider,
            google_provider,
            outlook_provider,
            holiday_provider: Arc::new(UnconfiguredHolidayProvider),
            slack_provider,
            gitlab_provider,
            github_provider,
            clickup_provider,
            local_ai_override: None,
            local_ai_timeout: crate::infrastructure::adapters::DEFAULT_LOCAL_AI_TIMEOUT,
            startup_ms,
            runtime: Mutex::new(RuntimeState {
                timer,
                manual_dnd,
                pending_sleep_gap: None,
                local_ai_health: initial_ai_health,
                cached_dnd: None,
                last_live_minute: None,
            }),
        };

        // Seed built-in /skill-creator-compliant skills into SQLite when empty.
        service.seed_builtin_skills_if_empty()?;

        // Ensure today's baseline schedule and session exist, then load initial block into timer.
        let today = service.clock.today_date();
        let settings = service.load_settings()?;
        let _ = service.ensure_today_session(&today, &settings)?;
        let _ = service.ensure_today_wellness(&today, &settings)?;
        let blocks = service.rebuild_schedule_for_date(&today, &settings)?;
        service.load_initial_timer_block(&blocks)?;

        Ok(service)
    }

    pub fn with_holiday_provider(mut self, provider: Arc<dyn HolidayProvider>) -> Self {
        self.holiday_provider = provider;
        self
    }

    pub fn with_local_ai_provider(
        mut self,
        provider: Arc<dyn LocalAIProvider>,
        timeout: std::time::Duration,
    ) -> Self {
        self.local_ai_override = Some(provider);
        self.local_ai_timeout = timeout;
        self
    }

    pub fn with_slack_provider(mut self, provider: Arc<dyn MessagingProvider>) -> Self {
        self.slack_provider = provider;
        self
    }

    pub fn with_gitlab_provider(mut self, provider: Arc<dyn TaskProvider>) -> Self {
        self.gitlab_provider = provider;
        self
    }

    pub fn with_github_provider(mut self, provider: Arc<dyn TaskProvider>) -> Self {
        self.github_provider = provider;
        self
    }

    pub fn with_clickup_provider(mut self, provider: Arc<dyn TaskProvider>) -> Self {
        self.clickup_provider = provider;
        self
    }

    fn account_dto(&self, rec: AccountRecord) -> AccountDto {
        let write_enabled = self.account_repo.is_write_enabled(&rec.id).unwrap_or(false);
        AccountDto::from_record(rec, write_enabled)
    }

    fn seed_builtin_skills_if_empty(&self) -> Result<(), AppError> {
        let existing = self.skill_repo.list()?;
        if existing.is_empty() {
            let now = fmt_utc_iso(self.clock.now_utc());
            for skill in build_default_skills(&now) {
                self.skill_repo.upsert(&skill_to_record(&skill))?;
            }
        }
        Ok(())
    }

    /// Best-effort write of built-in skill Markdown files to `~/.cadence/skills/*.md`.
    /// Call only at real app startup, never from `:memory:` unit tests.
    pub fn seed_skills_to_home_dir(&self) {
        if let Ok(skills) = self.list_ai_skills() {
            seed_skill_files_best_effort(&skills);
        }
    }

    pub fn startup_ms(&self) -> u64 {
        self.startup_ms
    }

    fn load_settings(&self) -> Result<WorkdaySettings, AppError> {
        Ok(settings_from_record(self.settings_repo.get()?))
    }

    fn day_bounds_utc(workday_date: &str) -> Result<(String, String), AppError> {
        let date = NaiveDate::parse_from_str(workday_date, "%Y-%m-%d")
            .map_err(|_| AppError::Validation(format!("invalid date: {workday_date}")))?;
        let start = Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN));
        let end = start + Duration::days(1);
        Ok((fmt_utc_iso(start), fmt_utc_iso(end)))
    }

    fn list_slots_for_date(
        &self,
        workday_date: &str,
        include_hidden: bool,
    ) -> Result<Vec<CalendarSlot>, AppError> {
        let (start_utc, end_utc) = Self::day_bounds_utc(workday_date)?;
        let records = self
            .slot_repo
            .list_for_range(&start_utc, &end_utc, include_hidden)?;
        Ok(records.into_iter().filter_map(slot_from_record).collect())
    }

    fn list_blocks_for_date(&self, workday_date: &str) -> Result<Vec<ScheduleBlock>, AppError> {
        let records = self.block_repo.list_for_date(workday_date)?;
        Ok(records.into_iter().filter_map(block_from_record).collect())
    }

    fn ensure_today_session(
        &self,
        workday_date: &str,
        settings: &WorkdaySettings,
    ) -> Result<WorkdaySession, AppError> {
        let overtime_logs = self.timecard_repo.list_overtime_logs(workday_date)?;
        let overtime_sum: i64 = overtime_logs.iter().map(|l| l.minutes_logged).sum();

        let mut session = match self.timecard_repo.get_session(workday_date)? {
            Some(record) => session_from_record(record, settings, overtime_sum),
            None => {
                let s = WorkdaySession::new_for_date(workday_date.to_string(), settings);
                self.timecard_repo.upsert_session(&session_to_record(&s))?;
                s
            }
        };
        session.recompute_live(self.clock.local_wall_now(), settings);
        if let Some(time_off) = self.time_off_repo.find_for_date(workday_date)? {
            if time_off.kind == "half_day_off" {
                session.target_work_min = settings.target_work_min() / 2;
                session.balance_min = session.actual_work_min - session.target_work_min;
                session.recompute_expected_exit(settings);
            } else {
                session.target_work_min = 0;
                session.balance_min = session.actual_work_min;
                session.recompute_expected_exit(settings);
            }
        }
        Ok(session)
    }

    fn ensure_today_wellness(
        &self,
        workday_date: &str,
        settings: &WorkdaySettings,
    ) -> Result<WellnessDailyLogRecord, AppError> {
        // Guarantee FK parent exists before upserting wellness_daily_logs.
        let _ = self.ensure_today_session(workday_date, settings)?;
        match self.timecard_repo.get_wellness(workday_date)? {
            Some(mut rec) => {
                if rec.water_goal != settings.water_goal_cups
                    || rec.stretch_goal != settings.stretch_goal_count
                {
                    rec.water_goal = settings.water_goal_cups;
                    rec.stretch_goal = settings.stretch_goal_count;
                    self.timecard_repo.upsert_wellness(&rec)?;
                }
                Ok(rec)
            }
            None => {
                let rec = WellnessDailyLogRecord {
                    workday_date: workday_date.to_string(),
                    water_cups: 0,
                    water_goal: settings.water_goal_cups,
                    stretch_count: 0,
                    stretch_goal: settings.stretch_goal_count,
                    pomodoros_done: 0,
                };
                self.timecard_repo.upsert_wellness(&rec)?;
                Ok(rec)
            }
        }
    }

    fn rebuild_schedule_for_date(
        &self,
        workday_date: &str,
        settings: &WorkdaySettings,
    ) -> Result<Vec<ScheduleBlock>, AppError> {
        let slots = self.list_slots_for_date(workday_date, false)?;
        let existing = self.list_blocks_for_date(workday_date)?;

        // Preserve manual blocks AND non-planned deterministic blocks (active/completed/skipped/snoozed).
        let preserved: Vec<ScheduleBlock> = existing
            .into_iter()
            .filter(|b| b.source == BlockSource::Manual || b.status != BlockStatus::Planned)
            .collect();

        let result = build_deterministic_schedule(workday_date, settings, &slots, &preserved)?;

        let new_deterministic_planned: Vec<ScheduleBlockRecord> = result
            .blocks
            .iter()
            .filter(|b| b.source == BlockSource::Deterministic && b.status == BlockStatus::Planned)
            .map(block_to_record)
            .collect();

        self.block_repo
            .replace_deterministic_for_date(workday_date, &new_deterministic_planned)?;

        self.list_blocks_for_date(workday_date)
    }

    fn next_hint_after(blocks: &[ScheduleBlock], current_id: &str) -> Option<String> {
        let idx = blocks.iter().position(|b| b.id == current_id)?;
        blocks
            .iter()
            .skip(idx + 1)
            .find(|b| b.status == BlockStatus::Planned && b.block_type != BlockType::Meeting)
            .map(|b| b.title.clone())
    }

    fn load_initial_timer_block(&self, blocks: &[ScheduleBlock]) -> Result<(), AppError> {
        let mut rt = self
            .runtime
            .lock()
            .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
        if rt.timer.active_block_id().is_some() {
            return Ok(());
        }
        if let Some(first) = blocks
            .iter()
            .find(|b| b.status == BlockStatus::Planned && b.block_type != BlockType::Meeting)
        {
            let hint = Self::next_hint_after(blocks, &first.id);
            rt.timer.load_block(first, hint);
        }
        Ok(())
    }

    fn find_holiday_for_date(
        &self,
        date: &str,
        country_code: &str,
    ) -> Result<Option<Holiday>, AppError> {
        let cc = country_code.trim().to_ascii_uppercase();
        Ok(self
            .holiday_repo
            .find_for_date(date, &cc)?
            .map(holiday_from_record))
    }

    fn invalidate_dnd_cache(&self) {
        if let Ok(mut rt) = self.runtime.lock() {
            rt.cached_dnd = None;
        }
    }

    fn compute_dnd_now(
        &self,
        settings: &WorkdaySettings,
        manual_enabled: bool,
    ) -> Result<DndStateDto, AppError> {
        let today = self.clock.today_date();
        let slots = self.list_slots_for_date(&today, false)?;
        let in_busy = is_in_busy_meeting(&slots, self.clock.local_wall_now());
        let has_full_day_time_off = self
            .time_off_repo
            .find_for_date(&today)?
            .map(|t| t.kind != "half_day_off")
            .unwrap_or(false);
        let is_holiday_today = self
            .find_holiday_for_date(&today, &settings.country_code)?
            .is_some()
            || has_full_day_time_off;
        Ok(compute_dnd_state_with_holiday(
            manual_enabled,
            in_busy,
            settings.auto_dnd_meetings,
            is_holiday_today,
        ))
    }

    pub fn get_dnd_state(&self) -> Result<DndStateDto, AppError> {
        let settings = self.load_settings()?;
        let manual_enabled = self
            .runtime
            .lock()
            .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?
            .manual_dnd;
        self.compute_dnd_now(&settings, manual_enabled)
    }

    pub fn get_bootstrap_state(&self) -> Result<BootstrapState, AppError> {
        let workday_date = self.clock.today_date();
        let settings = self.load_settings()?;
        let onboarding_completed = self
            .pref_repo
            .get(PREF_ONBOARDING_COMPLETED)?
            .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
            .unwrap_or(false);

        let session = self.ensure_today_session(&workday_date, &settings)?;
        let wellness = self.ensure_today_wellness(&workday_date, &settings)?;
        let overtime_logs: Vec<OvertimeLogDto> = self
            .timecard_repo
            .list_overtime_logs(&workday_date)?
            .into_iter()
            .map(OvertimeLogDto::from)
            .collect();
        let accounts: Vec<AccountDto> = self
            .account_repo
            .list()?
            .into_iter()
            .map(|rec| self.account_dto(rec))
            .collect();
        let slots_domain = self.list_slots_for_date(&workday_date, true)?;
        let calendar_slots: Vec<CalendarSlotDto> =
            slots_domain.iter().map(CalendarSlotDto::from).collect();
        let blocks_domain = self.list_blocks_for_date(&workday_date)?;
        let blocks: Vec<ScheduleBlockDto> =
            blocks_domain.iter().map(ScheduleBlockDto::from).collect();

        let (timer, manual_dnd, pending_sleep_gap, local_ai_health) = {
            let rt = self
                .runtime
                .lock()
                .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
            (
                rt.timer.snapshot(),
                rt.manual_dnd,
                rt.pending_sleep_gap.clone(),
                rt.local_ai_health.clone(),
            )
        };

        let today_holiday = self.find_holiday_for_date(&workday_date, &settings.country_code)?;
        let today_time_off = self.time_off_repo.find_for_date(&workday_date)?;
        let has_full_day_time_off = today_time_off
            .as_ref()
            .map(|t| t.kind != "half_day_off")
            .unwrap_or(false);
        let is_holiday_today = today_holiday.is_some() || has_full_day_time_off;
        let today_holiday_name = today_holiday.map(|h| h.name).or_else(|| {
            today_time_off
                .filter(|t| t.kind != "half_day_off")
                .map(|t| t.label)
        });
        let local_ai_config = local_ai_config_from_record(self.local_ai_repo.get()?);

        let now_wall = self.clock.local_wall_now();
        let visible_slots: Vec<CalendarSlot> = slots_domain
            .into_iter()
            .filter(|s| !s.hidden_locally)
            .collect();
        let in_busy = is_in_busy_meeting(&visible_slots, now_wall);
        let dnd = compute_dnd_state_with_holiday(
            manual_dnd,
            in_busy,
            settings.auto_dnd_meetings,
            is_holiday_today,
        );
        if let Ok(mut rt) = self.runtime.lock() {
            rt.cached_dnd = Some((self.clock.monotonic_secs(), dnd.clone()));
        }
        let version = env!("CARGO_PKG_VERSION");

        let mut session_dto = WorkdaySessionDto::from(&session);
        let live_worked = session.live_worked_min(now_wall);
        session_dto.actual_work_min = live_worked;
        session_dto.balance_min = live_worked - session.target_work_min;

        let tracking_start_date = self
            .pref_repo
            .get(PREF_TRACKING_START_DATE)?
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        let first_recorded_date = self.timecard_repo.first_recorded_session_date()?;
        let effective_start_date = tracking_start_date
            .as_deref()
            .or(first_recorded_date.as_deref())
            .unwrap_or(workday_date.as_str());
        let cumulative_balance_min = self
            .timecard_repo
            .cumulative_balance_since(effective_start_date)?;

        Ok(BootstrapState {
            workday_date,
            onboarding_completed,
            settings,
            session: session_dto,
            wellness: WellnessDailyLogDto::from(wellness),
            overtime_logs,
            accounts,
            calendar_slots,
            blocks,
            timer,
            dnd,
            pending_sleep_gap,
            metrics: RuntimeMetricsDto {
                startup_ms: self.startup_ms,
                idle_ram_mb: read_idle_ram_mb(),
                app_version: version.to_string(),
                release_channel: release_channel_from_version(version).to_string(),
            },
            is_holiday_today,
            today_holiday_name,
            local_ai_config,
            local_ai_health,
            cumulative_balance_min,
        })
    }

    pub fn save_settings(&self, settings: WorkdaySettings) -> Result<BootstrapState, AppError> {
        settings.validate()?;
        self.settings_repo.save(&settings_to_record(&settings))?;

        let today = self.clock.today_date();
        let mut session = self.ensure_today_session(&today, &settings)?;
        session.recompute_live(self.clock.local_wall_now(), &settings);
        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;

        let _ = self.ensure_today_wellness(&today, &settings)?;
        let blocks = self.rebuild_schedule_for_date(&today, &settings)?;
        self.load_initial_timer_block(&blocks)?;
        self.invalidate_dnd_cache();

        self.get_bootstrap_state()
    }

    pub fn complete_onboarding(
        &self,
        start_time: String,
        end_time: String,
        lunch_time: String,
    ) -> Result<BootstrapState, AppError> {
        let mut settings = self.load_settings()?;
        settings.start_time = start_time;
        settings.end_time = end_time;
        settings.lunch_time = lunch_time;
        settings.validate()?;
        self.settings_repo.save(&settings_to_record(&settings))?;
        self.pref_repo.set(PREF_ONBOARDING_COMPLETED, "1")?;

        let today = self.clock.today_date();
        let mut session = self.ensure_today_session(&today, &settings)?;
        session.recompute_live(self.clock.local_wall_now(), &settings);
        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;

        let _ = self.ensure_today_wellness(&today, &settings)?;
        let blocks = self.rebuild_schedule_for_date(&today, &settings)?;
        self.load_initial_timer_block(&blocks)?;
        self.invalidate_dnd_cache();

        self.get_bootstrap_state()
    }

    pub fn current_timer_snapshot(&self) -> Result<TimerSnapshotDto, AppError> {
        let rt = self
            .runtime
            .lock()
            .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
        Ok(rt.timer.snapshot())
    }

    pub fn tick(&self) -> Result<ServiceTickResult, AppError> {
        let today = self.clock.today_date();
        let mono = self.clock.monotonic_secs();
        let now_utc = self.clock.now_utc();
        let now_wall = self.clock.local_wall_now();
        let current_minute = now_wall.timestamp() / 60;

        let (outcome, manual_dnd, current_snap, cached_dnd_hit, minute_changed) = {
            let mut rt = self
                .runtime
                .lock()
                .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
            let outcome = rt.timer.tick(mono, now_utc);
            if let TickOutcome::SleepGapDetected {
                gap_min,
                slept_at_utc,
                woke_at_utc,
            } = &outcome
            {
                rt.pending_sleep_gap = Some(SleepGapDetectedEvent {
                    gap_min: *gap_min,
                    slept_at_utc: fmt_utc_iso(*slept_at_utc),
                    woke_at_utc: fmt_utc_iso(*woke_at_utc),
                });
            }
            let cached_dnd = rt.cached_dnd.as_ref().and_then(|(ts, state)| {
                if mono.saturating_sub(*ts) < DND_CACHE_TTL_SECS {
                    Some(state.clone())
                } else {
                    None
                }
            });
            let min_changed = rt.last_live_minute != Some(current_minute);
            if min_changed {
                rt.last_live_minute = Some(current_minute);
            }
            (
                outcome,
                rt.manual_dnd,
                rt.timer.snapshot(),
                cached_dnd,
                min_changed,
            )
        };

        let need_settings =
            cached_dnd_hit.is_none() || matches!(outcome, TickOutcome::Completed { .. });
        let loaded_settings = if need_settings {
            Some(self.load_settings()?)
        } else {
            None
        };

        let dnd = match cached_dnd_hit {
            Some(cached) => cached,
            None => {
                let settings = loaded_settings
                    .as_ref()
                    .expect("settings loaded when DND cache is stale");
                let fresh = self.compute_dnd_now(settings, manual_dnd)?;
                if let Ok(mut rt) = self.runtime.lock() {
                    rt.cached_dnd = Some((mono, fresh.clone()));
                }
                fresh
            }
        };

        let timecard_updated = if minute_changed {
            if let Some(rec) = self.timecard_repo.get_session(&today)? {
                if rec.status == WorkdayStatus::Working.as_str() {
                    let settings_ref = match loaded_settings.as_ref() {
                        Some(s) => s.clone(),
                        None => self.load_settings()?,
                    };
                    let session = session_from_record(rec, &settings_ref, 0);
                    let live_worked = session.live_worked_min(now_wall);
                    Some(TimecardUpdatedEvent {
                        workday_date: today.clone(),
                        balance_min: live_worked - session.target_work_min,
                        lunch_delta_min: session.lunch_delta_min,
                    })
                } else {
                    None
                }
            } else {
                None
            }
        } else {
            None
        };

        match outcome {
            TickOutcome::Unchanged => Ok(ServiceTickResult {
                timer_event: None,
                sleep_gap_event: None,
                schedule_updated_date: None,
                timecard_updated,
                completed_block: None,
                dnd,
                timer_snapshot: current_snap,
            }),
            TickOutcome::Ticked(snap) => Ok(ServiceTickResult {
                timer_event: Some(TimerTickEvent::from(&snap)),
                sleep_gap_event: None,
                schedule_updated_date: None,
                timecard_updated,
                completed_block: None,
                dnd,
                timer_snapshot: snap,
            }),
            TickOutcome::Completed {
                block_id,
                block_type,
            } => {
                let settings = loaded_settings
                    .as_ref()
                    .expect("settings loaded on TickOutcome::Completed");
                if let Some(ref id) = block_id {
                    let _ = self.block_repo.update_status(id, "completed")?;
                }
                if block_type == Some(BlockType::Pomodoro) {
                    let mut wellness = self.ensure_today_wellness(&today, settings)?;
                    wellness.pomodoros_done += 1;
                    self.timecard_repo.upsert_wellness(&wellness)?;
                }

                let blocks = self.list_blocks_for_date(&today)?;
                let next_snap = {
                    let mut rt = self.runtime.lock().map_err(|_| {
                        AppError::Provider("runtime state lock poisoned".to_string())
                    })?;
                    if let Some(nb) = blocks.iter().find(|b| {
                        b.status == BlockStatus::Planned
                            && b.block_type != BlockType::Meeting
                            && Some(b.id.as_str()) != block_id.as_deref()
                    }) {
                        let hint = Self::next_hint_after(&blocks, &nb.id);
                        rt.timer.load_block(nb, hint);
                    } else {
                        rt.timer.clear_block();
                    }
                    rt.timer.snapshot()
                };

                let completed_title = block_id
                    .as_deref()
                    .and_then(|id| blocks.iter().find(|b| b.id == id))
                    .map(|b| b.title.clone())
                    .unwrap_or_else(|| "Focus Block".to_string());

                Ok(ServiceTickResult {
                    timer_event: Some(TimerTickEvent::from(&next_snap)),
                    sleep_gap_event: None,
                    schedule_updated_date: Some(today),
                    timecard_updated,
                    completed_block: Some(BlockCompletedEvent {
                        block_id,
                        block_type,
                        completed_title,
                        next_title: next_snap.active_block_title.clone(),
                    }),
                    dnd,
                    timer_snapshot: next_snap,
                })
            }
            TickOutcome::SleepGapDetected {
                gap_min,
                slept_at_utc,
                woke_at_utc,
            } => Ok(ServiceTickResult {
                timer_event: Some(TimerTickEvent::from(&current_snap)),
                sleep_gap_event: Some(SleepGapDetectedEvent {
                    gap_min,
                    slept_at_utc: fmt_utc_iso(slept_at_utc),
                    woke_at_utc: fmt_utc_iso(woke_at_utc),
                }),
                schedule_updated_date: None,
                timecard_updated,
                completed_block: None,
                dnd,
                timer_snapshot: current_snap,
            }),
        }
    }

    pub fn set_manual_dnd(&self, enabled: bool) -> Result<DndStateDto, AppError> {
        {
            let mut rt = self
                .runtime
                .lock()
                .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
            rt.manual_dnd = enabled;
            rt.cached_dnd = None;
        }
        self.pref_repo
            .set(PREF_MANUAL_DND, if enabled { "1" } else { "0" })?;
        let settings = self.load_settings()?;
        self.compute_dnd_now(&settings, enabled)
    }

    pub fn clamp_widget_bounds(
        &self,
        saved_x: i32,
        saved_y: i32,
        width: i32,
        height: i32,
        monitors: &[MonitorRectDto],
    ) -> WidgetBoundsDto {
        clamp_widget_position(saved_x, saved_y, width, height, monitors)
    }

    fn provider_for(&self, provider: &str) -> Option<&Arc<dyn CalendarProvider>> {
        match provider {
            "ics" => Some(&self.ics_provider),
            "google_calendar" => Some(&self.google_provider),
            "outlook" => Some(&self.outlook_provider),
            _ => None,
        }
    }

    pub fn build_timecard_updated_event(
        &self,
        session: &WorkdaySessionDto,
    ) -> TimecardUpdatedEvent {
        TimecardUpdatedEvent {
            workday_date: session.workday_date.clone(),
            balance_min: session.balance_min,
            lunch_delta_min: session.lunch_delta_min,
        }
    }

    pub fn secret_store(&self) -> &Arc<dyn SecretStore> {
        &self.secret_store
    }

    pub fn clock(&self) -> &Arc<dyn ClockPort> {
        &self.clock
    }

    // --- v0.2.0 Reports ---
}

/// Best-effort idle RAM telemetry in MB (reads `/proc/self/status` VmRSS on Linux; `None` elsewhere).
pub fn read_idle_ram_mb() -> Option<f64> {
    #[cfg(target_os = "linux")]
    {
        let content = std::fs::read_to_string("/proc/self/status").ok()?;
        for line in content.lines() {
            if let Some(rest) = line.strip_prefix("VmRSS:") {
                let kb: f64 = rest.split_whitespace().next()?.parse().ok()?;
                return Some((kb / 1024.0 * 10.0).round() / 10.0);
            }
        }
        None
    }
    #[cfg(not(target_os = "linux"))]
    {
        None
    }
}
