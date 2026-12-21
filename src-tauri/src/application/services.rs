use std::collections::BTreeMap;
use std::sync::{Arc, Mutex};

use chrono::{Duration, NaiveDate, NaiveTime, TimeZone, Utc};
use uuid::Uuid;

use crate::application::dto::{
    backup_overtime_from_record, backup_overtime_to_record, backup_session_from_record,
    backup_session_to_record, backup_wellness_from_record, backup_wellness_to_record,
    block_from_record, block_to_record, fmt_utc_iso, holiday_from_record, holiday_to_record,
    local_ai_config_from_record, local_ai_config_to_record, release_channel_from_version,
    session_from_record, session_to_record, settings_from_record, settings_to_record,
    skill_from_record, skill_to_record, slot_from_record, wellness_snapshot_from_record,
    AccountAuthStatus, AccountDto, AccountProvider, BackupImportResult, BootstrapState,
    CalendarSlotDto, ConnectIcsInput, ConnectOAuthInput, CustomHolidayInput, DndStateDto,
    LocalEventDraft, MonitorRectDto, OvertimeLogDto, RebalanceResult, RuntimeMetricsDto,
    ScheduleBlockDto, SleepGapDetectedEvent, SyncStatusEvent, TimecardUpdatedEvent,
    TimerSnapshotDto, TimerTickEvent, WellnessDailyLogDto, WidgetBoundsDto, WorkdaySessionDto,
};
use crate::application::error::AppError;
use crate::application::ports::{
    CalendarProvider, ClockPort, HolidayProvider, LocalAIProvider, SecretStore,
};
use crate::domain::{
    build_daily_report, build_default_skills, build_deterministic_schedule, build_monthly_report,
    clamp_widget_position, compute_dnd_state_with_holiday, export_daily_csv, export_daily_markdown,
    export_monthly_csv, export_monthly_markdown, format_hh_mm, is_in_busy_meeting,
    parse_and_validate_backup, parse_hh_mm, plan_backup_import, validate_country_code,
    validate_iso_date, validate_year_month, AiAgentSkill, BackupBundle, BackupScope, BlockSource,
    BlockStatus, BlockType, CalendarSlot, CalendarSlotStatus, DailyReport, ExistingBackupState,
    Holiday, HolidayScope, HolidaySource, ImportMode, LocalAiConfig, LocalAiHealth, MonthlyReport,
    RebalanceDisplacedBlock, RebalanceFreeSlot, RebalanceMeeting, RebalanceRequest,
    ReportExportPayload, ScheduleBlock, SleepGapResolution, TickOutcome, TimecardPunch,
    TimerAction, TimerEngine, WorkdaySession, WorkdaySettings, BACKUP_APP_ID,
    BACKUP_SCHEMA_VERSION,
};
use crate::infrastructure::adapters::{
    build_provider_from_config, seed_skill_files_best_effort, LocalAiDecisionOutcome, LocalAiRouter,
};
use crate::infrastructure::db::{
    AccountRecord, AccountRepo, AiSkillRepo, CalendarSlotRecord, CalendarSlotRepo, Database,
    HolidayRepo, LocalAiSettingsRepo, OvertimeLogRecord, ScheduleBlockRecord, ScheduleBlockRepo,
    SettingsRepo, TimecardRepo, UiPrefRepo, WellnessDailyLogRecord,
};

const PREF_ONBOARDING_COMPLETED: &str = "onboarding_completed";
const PREF_MANUAL_DND: &str = "manual_dnd";

struct RuntimeState {
    timer: TimerEngine,
    manual_dnd: bool,
    pending_sleep_gap: Option<SleepGapDetectedEvent>,
    local_ai_health: LocalAiHealth,
}

#[derive(Debug, Clone)]
pub struct ServiceTickResult {
    pub timer_event: Option<TimerTickEvent>,
    pub sleep_gap_event: Option<SleepGapDetectedEvent>,
    pub schedule_updated_date: Option<String>,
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
    skill_repo: AiSkillRepo,
    local_ai_repo: LocalAiSettingsRepo,
    clock: Arc<dyn ClockPort>,
    secret_store: Arc<dyn SecretStore>,
    ics_provider: Arc<dyn CalendarProvider>,
    google_provider: Arc<dyn CalendarProvider>,
    outlook_provider: Arc<dyn CalendarProvider>,
    holiday_provider: Arc<dyn HolidayProvider>,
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
        let skill_repo = AiSkillRepo::new(db.clone());
        let local_ai_repo = LocalAiSettingsRepo::new(db.clone());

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
            skill_repo,
            local_ai_repo,
            clock,
            secret_store,
            ics_provider,
            google_provider,
            outlook_provider,
            holiday_provider: Arc::new(UnconfiguredHolidayProvider),
            local_ai_override: None,
            local_ai_timeout: crate::infrastructure::adapters::DEFAULT_LOCAL_AI_TIMEOUT,
            startup_ms,
            runtime: Mutex::new(RuntimeState {
                timer,
                manual_dnd,
                pending_sleep_gap: None,
                local_ai_health: initial_ai_health,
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
        session.recompute_live(self.clock.now_utc(), settings);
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

    fn compute_dnd_now(
        &self,
        settings: &WorkdaySettings,
        manual_enabled: bool,
    ) -> Result<DndStateDto, AppError> {
        let today = self.clock.today_date();
        let slots = self.list_slots_for_date(&today, false)?;
        let in_busy = is_in_busy_meeting(&slots, self.clock.now_utc());
        let is_holiday_today = self
            .find_holiday_for_date(&today, &settings.country_code)?
            .is_some();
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
            .map(AccountDto::from)
            .collect();
        let calendar_slots: Vec<CalendarSlotDto> = self
            .list_slots_for_date(&workday_date, true)?
            .iter()
            .map(CalendarSlotDto::from)
            .collect();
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
        let is_holiday_today = today_holiday.is_some();
        let today_holiday_name = today_holiday.map(|h| h.name);
        let local_ai_config = local_ai_config_from_record(self.local_ai_repo.get()?);

        let dnd = self.compute_dnd_now(&settings, manual_dnd)?;
        let version = env!("CARGO_PKG_VERSION");

        Ok(BootstrapState {
            workday_date,
            onboarding_completed,
            settings,
            session: WorkdaySessionDto::from(&session),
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
        })
    }

    pub fn save_settings(&self, settings: WorkdaySettings) -> Result<BootstrapState, AppError> {
        settings.validate()?;
        self.settings_repo.save(&settings_to_record(&settings))?;

        let today = self.clock.today_date();
        let mut session = self.ensure_today_session(&today, &settings)?;
        session.recompute_live(self.clock.now_utc(), &settings);
        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;

        let _ = self.ensure_today_wellness(&today, &settings)?;
        let blocks = self.rebuild_schedule_for_date(&today, &settings)?;
        self.load_initial_timer_block(&blocks)?;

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
        session.recompute_live(self.clock.now_utc(), &settings);
        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;

        let _ = self.ensure_today_wellness(&today, &settings)?;
        let blocks = self.rebuild_schedule_for_date(&today, &settings)?;
        self.load_initial_timer_block(&blocks)?;

        self.get_bootstrap_state()
    }

    pub fn punch_timecard(&self, punch: TimecardPunch) -> Result<WorkdaySessionDto, AppError> {
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let mut session = self.ensure_today_session(&today, &settings)?;
        session.apply_punch(punch, self.clock.now_utc(), &settings)?;
        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;
        Ok(WorkdaySessionDto::from(&session))
    }

    pub fn authorize_overtime(
        &self,
        minutes: i64,
        reason: Option<String>,
    ) -> Result<WorkdaySessionDto, AppError> {
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let mut session = self.ensure_today_session(&today, &settings)?;
        let log_id = format!("ot-{}", Uuid::new_v4());
        let log = session.authorize_overtime(
            log_id,
            minutes,
            reason,
            self.clock.now_utc(),
            settings.max_overtime_min,
        )?;
        let rec: OvertimeLogRecord = (&log).into();
        self.timecard_repo.insert_overtime_log(&rec)?;
        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;
        Ok(WorkdaySessionDto::from(&session))
    }

    pub fn log_wellness(&self, kind: &str) -> Result<WellnessDailyLogDto, AppError> {
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let mut wellness = self.ensure_today_wellness(&today, &settings)?;
        match kind {
            "water" => wellness.water_cups += 1,
            "stretch" => wellness.stretch_count += 1,
            other => {
                return Err(AppError::Validation(format!(
                    "unsupported wellness kind '{other}' (expected 'water' or 'stretch')"
                )));
            }
        }
        self.timecard_repo.upsert_wellness(&wellness)?;
        Ok(WellnessDailyLogDto::from(wellness))
    }

    pub fn timer_action(
        &self,
        action: TimerAction,
        snooze_min: Option<i64>,
    ) -> Result<TimerSnapshotDto, AppError> {
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let mono = self.clock.monotonic_secs();
        let now = self.clock.now_utc();

        let (snapshot, completed_pomodoro, block_update) = {
            let mut rt = self
                .runtime
                .lock()
                .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;

            let prev_id = rt.timer.active_block_id().map(ToOwned::to_owned);
            let prev_type = rt.timer.active_block_type();

            let mut snap = rt.timer.apply_action(action, snooze_min, mono, now)?;
            let mut completed_pomo = false;
            let mut blk_upd: Option<(String, &'static str)> = None;

            match action {
                TimerAction::Start | TimerAction::Resume => {
                    if let Some(ref id) = prev_id {
                        blk_upd = Some((id.clone(), "active"));
                    }
                }
                TimerAction::Complete => {
                    if prev_type == Some(BlockType::Pomodoro) {
                        completed_pomo = true;
                    }
                    if let Some(ref id) = prev_id {
                        blk_upd = Some((id.clone(), "completed"));
                    }
                }
                TimerAction::Skip => {
                    if let Some(ref id) = prev_id {
                        blk_upd = Some((id.clone(), "skipped"));
                    }
                }
                TimerAction::Snooze => {
                    if let Some(ref id) = prev_id {
                        blk_upd = Some((id.clone(), "snoozed"));
                    }
                }
                TimerAction::Pause => {}
            }

            if matches!(action, TimerAction::Complete | TimerAction::Skip) {
                let blocks = self.list_blocks_for_date(&today)?;
                let next_blk = blocks.iter().find(|b| {
                    b.status == BlockStatus::Planned
                        && b.block_type != BlockType::Meeting
                        && Some(b.id.as_str()) != prev_id.as_deref()
                });
                if let Some(nb) = next_blk {
                    let hint = Self::next_hint_after(&blocks, &nb.id);
                    rt.timer.load_block(nb, hint);
                } else {
                    rt.timer.clear_block();
                }
                snap = rt.timer.snapshot();
            }

            (snap, completed_pomo, blk_upd)
        };

        if let Some((id, status)) = block_update {
            let _ = self.block_repo.update_status(&id, status)?;
        }

        if completed_pomodoro {
            let mut wellness = self.ensure_today_wellness(&today, &settings)?;
            wellness.pomodoros_done += 1;
            self.timecard_repo.upsert_wellness(&wellness)?;
        }

        Ok(snapshot)
    }

    pub fn tick(&self) -> Result<ServiceTickResult, AppError> {
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let mono = self.clock.monotonic_secs();
        let now = self.clock.now_utc();

        let (outcome, manual_dnd, current_snap) = {
            let mut rt = self
                .runtime
                .lock()
                .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
            let outcome = rt.timer.tick(mono, now);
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
            (outcome, rt.manual_dnd, rt.timer.snapshot())
        };

        let dnd = self.compute_dnd_now(&settings, manual_dnd)?;

        match outcome {
            TickOutcome::Unchanged => Ok(ServiceTickResult {
                timer_event: None,
                sleep_gap_event: None,
                schedule_updated_date: None,
                dnd,
                timer_snapshot: current_snap,
            }),
            TickOutcome::Ticked(snap) => Ok(ServiceTickResult {
                timer_event: Some(TimerTickEvent::from(&snap)),
                sleep_gap_event: None,
                schedule_updated_date: None,
                dnd,
                timer_snapshot: snap,
            }),
            TickOutcome::Completed {
                block_id,
                block_type,
            } => {
                if let Some(ref id) = block_id {
                    let _ = self.block_repo.update_status(id, "completed")?;
                }
                if block_type == Some(BlockType::Pomodoro) {
                    let mut wellness = self.ensure_today_wellness(&today, &settings)?;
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

                Ok(ServiceTickResult {
                    timer_event: Some(TimerTickEvent::from(&next_snap)),
                    sleep_gap_event: None,
                    schedule_updated_date: Some(today),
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
                dnd,
                timer_snapshot: current_snap,
            }),
        }
    }

    pub fn create_local_event(
        &self,
        draft: LocalEventDraft,
    ) -> Result<Vec<ScheduleBlockDto>, AppError> {
        let title = draft.title.trim();
        if title.is_empty() {
            return Err(AppError::Validation(
                "event title cannot be empty".to_string(),
            ));
        }
        let date = NaiveDate::parse_from_str(&draft.workday_date, "%Y-%m-%d").map_err(|_| {
            AppError::Validation(format!("invalid workday_date: {}", draft.workday_date))
        })?;
        let start_min = parse_hh_mm("start_time", &draft.start_time)?;
        let dur_min = draft.duration_min.max(5);
        let midnight = Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN));
        let start_at = midnight + Duration::minutes(start_min);
        let end_at = start_at + Duration::minutes(dur_min);

        let block = ScheduleBlock {
            id: format!("local-{}", Uuid::new_v4()),
            workday_date: draft.workday_date.clone(),
            title: title.to_string(),
            block_type: draft.block_type,
            task_id: None,
            calendar_slot_id: None,
            start_at,
            end_at,
            status: BlockStatus::Planned,
            source: BlockSource::Manual,
        };
        self.block_repo.insert(&block_to_record(&block))?;

        let settings = self.load_settings()?;
        let blocks = self.rebuild_schedule_for_date(&draft.workday_date, &settings)?;
        Ok(blocks.iter().map(ScheduleBlockDto::from).collect())
    }

    pub fn hide_calendar_slot(
        &self,
        slot_id: &str,
        hidden: bool,
    ) -> Result<BootstrapState, AppError> {
        let affected = self.slot_repo.set_hidden_locally(slot_id, hidden)?;
        if affected == 0 {
            return Err(AppError::NotFound(format!("calendar slot '{slot_id}'")));
        }
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let _ = self.rebuild_schedule_for_date(&today, &settings)?;
        self.get_bootstrap_state()
    }

    pub fn set_manual_dnd(&self, enabled: bool) -> Result<DndStateDto, AppError> {
        {
            let mut rt = self
                .runtime
                .lock()
                .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
            rt.manual_dnd = enabled;
        }
        self.pref_repo
            .set(PREF_MANUAL_DND, if enabled { "1" } else { "0" })?;
        let settings = self.load_settings()?;
        self.compute_dnd_now(&settings, enabled)
    }

    pub fn resolve_sleep_gap(
        &self,
        resolution: SleepGapResolution,
        gap_min: i64,
    ) -> Result<WorkdaySessionDto, AppError> {
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        {
            let mut rt = self
                .runtime
                .lock()
                .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
            rt.pending_sleep_gap = None;
        }
        let mut session = self.ensure_today_session(&today, &settings)?;
        session.apply_sleep_gap_resolution(resolution, gap_min, &settings);
        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;
        Ok(WorkdaySessionDto::from(&session))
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

    pub async fn connect_ics_account(
        &self,
        input: ConnectIcsInput,
    ) -> Result<AccountDto, AppError> {
        let label = input.label.trim();
        let url = input.url.trim();
        if label.is_empty() {
            return Err(AppError::Validation(
                "account label cannot be empty".to_string(),
            ));
        }
        if url.is_empty() {
            return Err(AppError::Validation(
                "ICS URL or file path cannot be empty".to_string(),
            ));
        }
        let is_valid_scheme = url.starts_with("https://")
            || url.starts_with("http://")
            || url.starts_with("file://")
            || std::path::Path::new(url).exists();
        if !is_valid_scheme {
            return Err(AppError::Validation(
                "ICS source must be https://, http://, file://, or an existing local file path"
                    .to_string(),
            ));
        }

        let account_id = format!("acc-ics-{}", Uuid::new_v4());
        let record = AccountRecord {
            id: account_id.clone(),
            provider: AccountProvider::Ics.as_str().to_string(),
            label: label.to_string(),
            base_url: Some(url.to_string()),
            auth_status: AccountAuthStatus::Connected.as_str().to_string(),
            is_enabled: true,
            last_synced_at: None,
        };
        self.account_repo.upsert(&record)?;

        // Attempt an immediate read-only sync without failing account creation if network is offline.
        let _ = self.sync_single_account(&record).await;
        let updated = self.account_repo.get(&account_id)?.unwrap_or(record);
        Ok(AccountDto::from(updated))
    }

    pub fn register_oauth_account_with_tokens(
        &self,
        input: &ConnectOAuthInput,
        access_token: &str,
        refresh_token: Option<&str>,
    ) -> Result<AccountDto, AppError> {
        let label = input.label.trim();
        let client_id = input.client_id.trim();
        if label.is_empty() {
            return Err(AppError::Validation(
                "account label cannot be empty".to_string(),
            ));
        }
        if client_id.is_empty() {
            return Err(AppError::Validation(
                "OAuth client_id cannot be empty".to_string(),
            ));
        }
        let provider = match input.provider.as_str() {
            "google_calendar" => AccountProvider::GoogleCalendar,
            "outlook" => AccountProvider::Outlook,
            other => {
                return Err(AppError::Validation(format!(
                    "unsupported OAuth provider '{other}'"
                )));
            }
        };

        let account_id = format!("acc-oauth-{}", Uuid::new_v4());
        // Tokens and client_id live exclusively in SecretStore (OS Keychain), never SQLite.
        self.secret_store
            .set_secret(&format!("oauth:{account_id}:client_id"), client_id)?;
        self.secret_store
            .set_secret(&format!("oauth:{account_id}:access_token"), access_token)?;
        if let Some(rt) = refresh_token {
            self.secret_store
                .set_secret(&format!("oauth:{account_id}:refresh_token"), rt)?;
        }

        let record = AccountRecord {
            id: account_id,
            provider: provider.as_str().to_string(),
            label: label.to_string(),
            base_url: None,
            auth_status: AccountAuthStatus::Connected.as_str().to_string(),
            is_enabled: true,
            last_synced_at: Some(fmt_utc_iso(self.clock.now_utc())),
        };
        self.account_repo.upsert(&record)?;
        Ok(AccountDto::from(record))
    }

    pub fn disconnect_account(&self, account_id: &str) -> Result<(), AppError> {
        let _ = self
            .secret_store
            .delete_secret(&format!("oauth:{account_id}:client_id"));
        let _ = self
            .secret_store
            .delete_secret(&format!("oauth:{account_id}:access_token"));
        let _ = self
            .secret_store
            .delete_secret(&format!("oauth:{account_id}:refresh_token"));
        let _ = self.account_repo.delete(account_id)?;

        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let _ = self.rebuild_schedule_for_date(&today, &settings)?;
        Ok(())
    }

    fn provider_for(&self, provider: &str) -> Option<&Arc<dyn CalendarProvider>> {
        match provider {
            "ics" => Some(&self.ics_provider),
            "google_calendar" => Some(&self.google_provider),
            "outlook" => Some(&self.outlook_provider),
            _ => None,
        }
    }

    async fn sync_single_account(&self, account: &AccountRecord) -> SyncStatusEvent {
        let Some(provider) = self.provider_for(&account.provider) else {
            return SyncStatusEvent {
                account_id: account.id.clone(),
                status: "error".to_string(),
                message: Some("unsupported provider in v0.1.0".to_string()),
            };
        };

        let today = self.clock.today_date();
        let date = NaiveDate::parse_from_str(&today, "%Y-%m-%d")
            .unwrap_or_else(|_| self.clock.now_utc().date_naive());
        let start_utc = Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN));
        let end_utc = start_utc + Duration::days(2);

        match provider
            .fetch_events(&account.id, account.base_url.as_deref(), start_utc, end_utc)
            .await
        {
            Ok(events) => {
                for ev in events {
                    if ev.end_at <= ev.start_at {
                        continue;
                    }
                    let slot_id = format!("slot-{}-{}", account.id, Uuid::new_v4().simple());
                    let rec = CalendarSlotRecord {
                        id: slot_id,
                        account_id: account.id.clone(),
                        external_id: ev.external_id,
                        title: ev.title,
                        start_at: fmt_utc_iso(ev.start_at),
                        end_at: fmt_utc_iso(ev.end_at),
                        status: ev.status.as_str().to_string(),
                        rsvp_status: ev.rsvp_status.as_str().to_string(),
                        hidden_locally: false,
                    };
                    if let Err(err) = self.slot_repo.upsert(&rec) {
                        return SyncStatusEvent {
                            account_id: account.id.clone(),
                            status: "error".to_string(),
                            message: Some(AppError::Db(err).sanitized_message()),
                        };
                    }
                }
                let now_iso = fmt_utc_iso(self.clock.now_utc());
                let _ =
                    self.account_repo
                        .update_sync_status(&account.id, "connected", Some(&now_iso));
                SyncStatusEvent {
                    account_id: account.id.clone(),
                    status: "ok".to_string(),
                    message: None,
                }
            }
            Err(AppError::AuthExpired(msg)) => {
                let _ = self
                    .account_repo
                    .update_sync_status(&account.id, "expired", None);
                SyncStatusEvent {
                    account_id: account.id.clone(),
                    status: "expired".to_string(),
                    message: Some(AppError::AuthExpired(msg).sanitized_message()),
                }
            }
            Err(err) => {
                let _ = self
                    .account_repo
                    .update_sync_status(&account.id, "error", None);
                SyncStatusEvent {
                    account_id: account.id.clone(),
                    status: "error".to_string(),
                    message: Some(err.sanitized_message()),
                }
            }
        }
    }

    pub async fn sync_calendars(&self) -> Result<SyncOutcome, AppError> {
        let accounts = self.account_repo.list()?;
        let mut events = Vec::new();
        for account in &accounts {
            if !account.is_enabled {
                continue;
            }
            events.push(SyncStatusEvent {
                account_id: account.id.clone(),
                status: "syncing".to_string(),
                message: None,
            });
            events.push(self.sync_single_account(account).await);
        }

        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let _ = self.rebuild_schedule_for_date(&today, &settings)?;

        let updated_accounts = self
            .account_repo
            .list()?
            .into_iter()
            .map(AccountDto::from)
            .collect();

        Ok(SyncOutcome {
            accounts: updated_accounts,
            events,
            workday_date: today,
        })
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

    pub fn get_daily_report(&self, workday_date: &str) -> Result<DailyReport, AppError> {
        validate_iso_date(workday_date)?;
        let settings = self.load_settings()?;
        let overtime_sum: i64 = self
            .timecard_repo
            .list_overtime_logs(workday_date)?
            .iter()
            .map(|l| l.minutes_logged)
            .sum();
        let session = self
            .timecard_repo
            .get_session(workday_date)?
            .map(|rec| session_from_record(rec, &settings, overtime_sum));
        let wellness = self
            .timecard_repo
            .get_wellness(workday_date)?
            .map(|rec| wellness_snapshot_from_record(&rec));
        let blocks = self.list_blocks_for_date(workday_date)?;
        let cc = settings.country_code.trim().to_ascii_uppercase();
        let holidays: Vec<Holiday> = self
            .holiday_repo
            .find_for_date(workday_date, &cc)?
            .into_iter()
            .map(holiday_from_record)
            .collect();

        Ok(build_daily_report(
            workday_date,
            &settings,
            session.as_ref(),
            wellness.as_ref(),
            &blocks,
            &holidays,
        )?)
    }

    pub fn get_monthly_report(&self, year_month: &str) -> Result<MonthlyReport, AppError> {
        validate_year_month(year_month)?;
        let settings = self.load_settings()?;
        let cc = settings.country_code.trim().to_ascii_uppercase();

        let overtime_logs = self.timecard_repo.list_overtime_for_month(year_month)?;
        let mut overtime_by_date: BTreeMap<String, i64> = BTreeMap::new();
        for log in overtime_logs {
            *overtime_by_date.entry(log.workday_date).or_insert(0) += log.minutes_logged;
        }

        let sessions: Vec<WorkdaySession> = self
            .timecard_repo
            .list_sessions_for_month(year_month)?
            .into_iter()
            .map(|rec| {
                let ot = overtime_by_date
                    .get(&rec.workday_date)
                    .copied()
                    .unwrap_or(0);
                session_from_record(rec, &settings, ot)
            })
            .collect();

        let wellness: Vec<_> = self
            .timecard_repo
            .list_wellness_for_month(year_month)?
            .iter()
            .map(wellness_snapshot_from_record)
            .collect();

        let holidays: Vec<Holiday> = self
            .holiday_repo
            .list_for_month(year_month, &cc)?
            .into_iter()
            .map(holiday_from_record)
            .collect();

        Ok(build_monthly_report(
            year_month, &sessions, &wellness, &holidays,
        )?)
    }

    pub fn export_report(
        &self,
        scope: &str,
        target: &str,
        format: &str,
    ) -> Result<ReportExportPayload, AppError> {
        match (scope, format) {
            ("daily", "csv") => Ok(export_daily_csv(&self.get_daily_report(target)?)),
            ("daily", "markdown") => Ok(export_daily_markdown(&self.get_daily_report(target)?)),
            ("monthly", "csv") => Ok(export_monthly_csv(&self.get_monthly_report(target)?)),
            ("monthly", "markdown") => {
                Ok(export_monthly_markdown(&self.get_monthly_report(target)?))
            }
            _ => Err(AppError::Validation(format!(
                "unsupported report export combination: scope='{scope}', format='{format}'"
            ))),
        }
    }

    // --- v0.2.0 Portable Sanitized Backup (NEVER exports OS Keychain tokens) ---

    pub fn export_backup(&self, scope: BackupScope) -> Result<ReportExportPayload, AppError> {
        let version = env!("CARGO_PKG_VERSION");
        let channel = release_channel_from_version(version);
        let today = self.clock.today_date();
        let exported_at = fmt_utc_iso(self.clock.now_utc());

        let include_settings = matches!(scope, BackupScope::Full | BackupScope::Settings);
        let include_timecard = matches!(scope, BackupScope::Full | BackupScope::Timecard);

        let bundle = BackupBundle {
            schema_version: BACKUP_SCHEMA_VERSION.to_string(),
            app: BACKUP_APP_ID.to_string(),
            app_version: version.to_string(),
            release_channel: channel.to_string(),
            scope,
            exported_at,
            workday_settings: if include_settings {
                Some(self.load_settings()?)
            } else {
                None
            },
            holidays: if include_settings {
                Some(
                    self.holiday_repo
                        .list_all()?
                        .into_iter()
                        .map(holiday_from_record)
                        .collect(),
                )
            } else {
                None
            },
            ai_agent_skills: if include_settings {
                Some(
                    self.skill_repo
                        .list()?
                        .into_iter()
                        .map(skill_from_record)
                        .collect(),
                )
            } else {
                None
            },
            workday_sessions: if include_timecard {
                Some(
                    self.timecard_repo
                        .list_all_sessions()?
                        .into_iter()
                        .map(backup_session_from_record)
                        .collect(),
                )
            } else {
                None
            },
            wellness_daily_logs: if include_timecard {
                Some(
                    self.timecard_repo
                        .list_all_wellness()?
                        .into_iter()
                        .map(backup_wellness_from_record)
                        .collect(),
                )
            } else {
                None
            },
            overtime_logs: if include_timecard {
                Some(
                    self.timecard_repo
                        .list_all_overtime()?
                        .into_iter()
                        .map(backup_overtime_from_record)
                        .collect(),
                )
            } else {
                None
            },
        };

        let content = serde_json::to_string_pretty(&bundle)
            .map_err(|e| AppError::Provider(format!("backup serialization failed: {e}")))?;

        Ok(ReportExportPayload {
            filename: format!("cadence-{}-{today}.json", scope.as_str()),
            mime_type: "application/json".to_string(),
            content,
        })
    }

    pub fn import_backup(
        &self,
        bundle_json: &str,
        mode: ImportMode,
    ) -> Result<BackupImportResult, AppError> {
        let current_version = env!("CARGO_PKG_VERSION");
        let (bundle, warnings) = parse_and_validate_backup(bundle_json, current_version)?;

        let existing = ExistingBackupState {
            holidays: self
                .holiday_repo
                .list_all()?
                .into_iter()
                .map(holiday_from_record)
                .collect(),
            ai_agent_skills: self
                .skill_repo
                .list()?
                .into_iter()
                .map(skill_from_record)
                .collect(),
            workday_sessions: self
                .timecard_repo
                .list_all_sessions()?
                .into_iter()
                .map(backup_session_from_record)
                .collect(),
            wellness_daily_logs: self
                .timecard_repo
                .list_all_wellness()?
                .into_iter()
                .map(backup_wellness_from_record)
                .collect(),
            overtime_logs: self
                .timecard_repo
                .list_all_overtime()?
                .into_iter()
                .map(backup_overtime_from_record)
                .collect(),
        };

        let planned = plan_backup_import(bundle, mode, &existing, warnings);

        if let Some(ref settings) = planned.workday_settings {
            self.settings_repo.save(&settings_to_record(settings))?;
        }
        if let Some(ref holidays) = planned.holidays {
            let recs: Vec<_> = holidays.iter().map(holiday_to_record).collect();
            match mode {
                ImportMode::Replace => self.holiday_repo.replace_all(&recs)?,
                ImportMode::Merge => self.holiday_repo.upsert_many(&recs)?,
            }
        }
        if let Some(ref skills) = planned.ai_agent_skills {
            let recs: Vec<_> = skills.iter().map(skill_to_record).collect();
            match mode {
                ImportMode::Replace => self.skill_repo.replace_all(&recs)?,
                ImportMode::Merge => {
                    for rec in &recs {
                        self.skill_repo.upsert(rec)?;
                    }
                }
            }
        }
        if planned.workday_sessions.is_some()
            || planned.wellness_daily_logs.is_some()
            || planned.overtime_logs.is_some()
        {
            match mode {
                ImportMode::Replace => {
                    let s_recs: Vec<_> = planned
                        .workday_sessions
                        .as_deref()
                        .unwrap_or(&[])
                        .iter()
                        .map(backup_session_to_record)
                        .collect();
                    let w_recs: Vec<_> = planned
                        .wellness_daily_logs
                        .as_deref()
                        .unwrap_or(&[])
                        .iter()
                        .map(backup_wellness_to_record)
                        .collect();
                    let o_recs: Vec<_> = planned
                        .overtime_logs
                        .as_deref()
                        .unwrap_or(&[])
                        .iter()
                        .map(backup_overtime_to_record)
                        .collect();
                    self.timecard_repo
                        .replace_timecard_history(&s_recs, &w_recs, &o_recs)?;
                }
                ImportMode::Merge => {
                    if let Some(ref sessions) = planned.workday_sessions {
                        for s in sessions {
                            self.timecard_repo
                                .upsert_session(&backup_session_to_record(s))?;
                        }
                    }
                    if let Some(ref wellness) = planned.wellness_daily_logs {
                        for w in wellness {
                            if self.timecard_repo.get_session(&w.workday_date)?.is_some() {
                                self.timecard_repo
                                    .upsert_wellness(&backup_wellness_to_record(w))?;
                            }
                        }
                    }
                    if let Some(ref overtime) = planned.overtime_logs {
                        let existing_ids: std::collections::BTreeSet<String> = self
                            .timecard_repo
                            .list_all_overtime()?
                            .into_iter()
                            .map(|o| o.id)
                            .collect();
                        for o in overtime {
                            if !existing_ids.contains(&o.id)
                                && self.timecard_repo.get_session(&o.workday_date)?.is_some()
                            {
                                self.timecard_repo
                                    .insert_overtime_log(&backup_overtime_to_record(o))?;
                            }
                        }
                    }
                }
            }
        }

        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let _ = self.rebuild_schedule_for_date(&today, &settings)?;
        let state = self.get_bootstrap_state()?;

        Ok(BackupImportResult {
            mode: planned.mode,
            restored_sections: planned.restored_sections,
            warnings: planned.warnings,
            state,
        })
    }

    // --- v0.2.0 Holidays ---

    pub fn list_holidays(
        &self,
        year: i32,
        country_code: Option<String>,
    ) -> Result<Vec<Holiday>, AppError> {
        let cc = match country_code {
            Some(ref raw) if !raw.trim().is_empty() => validate_country_code(raw)?,
            _ => validate_country_code(&self.load_settings()?.country_code)?,
        };
        Ok(self
            .holiday_repo
            .list_for_year(year, &cc)?
            .into_iter()
            .map(holiday_from_record)
            .collect())
    }

    pub async fn sync_holidays(&self, year: i32) -> Result<Vec<Holiday>, AppError> {
        if !(1970..=2100).contains(&year) {
            return Err(AppError::Validation(format!(
                "invalid holiday year '{year}' (expected 1970..=2100)"
            )));
        }
        let cc = validate_country_code(&self.load_settings()?.country_code)?;
        let fetched = self.holiday_provider.fetch_holidays(year, &cc).await?;
        let recs: Vec<_> = fetched.iter().map(holiday_to_record).collect();
        self.holiday_repo.upsert_many(&recs)?;
        self.list_holidays(year, Some(cc))
    }

    pub fn add_custom_holiday(&self, input: CustomHolidayInput) -> Result<Holiday, AppError> {
        let holiday = Holiday {
            date: input.date.trim().to_string(),
            country_code: validate_country_code(&input.country_code)?,
            scope: input.scope,
            name: input.name.trim().to_string(),
            source: HolidaySource::Manual,
        };
        holiday.validate()?;
        self.holiday_repo.upsert(&holiday_to_record(&holiday))?;
        Ok(holiday)
    }

    pub fn delete_holiday(
        &self,
        date: &str,
        country_code: &str,
        scope: HolidayScope,
    ) -> Result<(), AppError> {
        validate_iso_date(date)?;
        let cc = validate_country_code(country_code)?;
        self.holiday_repo.delete(date, &cc, scope.as_str())?;
        Ok(())
    }

    // --- v0.2.0 Local AI & Skills ---

    pub fn get_local_ai_config(&self) -> Result<LocalAiConfig, AppError> {
        Ok(local_ai_config_from_record(self.local_ai_repo.get()?))
    }

    pub fn save_local_ai_config(
        &self,
        mut config: LocalAiConfig,
    ) -> Result<LocalAiConfig, AppError> {
        config.validate()?;
        config.base_url = config.base_url.trim().trim_end_matches('/').to_string();
        config.model = config.model.trim().to_string();
        config.updated_at = fmt_utc_iso(self.clock.now_utc());
        self.local_ai_repo
            .save(&local_ai_config_to_record(&config))?;

        let health = if config.enabled {
            LocalAiHealth::deterministic("Not tested yet — Deterministic Mode active", None)
        } else {
            LocalAiHealth::deterministic("Deterministic Mode (Local AI disabled)", None)
        };
        if let Ok(mut rt) = self.runtime.lock() {
            rt.local_ai_health = health;
        }
        Ok(config)
    }

    fn build_local_ai_router(
        &self,
        config: &LocalAiConfig,
        temperature: f64,
    ) -> Result<LocalAiRouter, AppError> {
        let provider = match &self.local_ai_override {
            Some(override_p) => override_p.clone(),
            None => build_provider_from_config(config, temperature)?,
        };
        let router = LocalAiRouter::new(config, provider)?.with_timeout(self.local_ai_timeout);
        Ok(router)
    }

    pub async fn check_local_ai_health(&self) -> Result<LocalAiHealth, AppError> {
        let config = self.get_local_ai_config()?;
        let health = match self.build_local_ai_router(&config, 0.2) {
            Ok(router) => router.check_health().await,
            Err(_) => LocalAiHealth::deterministic("Rejected non-loopback Local AI endpoint", None),
        };
        if let Ok(mut rt) = self.runtime.lock() {
            rt.local_ai_health = health.clone();
        }
        Ok(health)
    }

    pub fn list_ai_skills(&self) -> Result<Vec<AiAgentSkill>, AppError> {
        Ok(self
            .skill_repo
            .list()?
            .into_iter()
            .map(skill_from_record)
            .collect())
    }

    pub fn save_ai_skill(&self, mut skill: AiAgentSkill) -> Result<AiAgentSkill, AppError> {
        skill.validate()?;
        skill.updated_at = fmt_utc_iso(self.clock.now_utc());
        self.skill_repo.upsert(&skill_to_record(&skill))?;
        Ok(skill)
    }

    pub fn delete_ai_skill(&self, id: &str) -> Result<(), AppError> {
        self.skill_repo.delete(id)?;
        Ok(())
    }

    pub async fn rebalance_day(&self, workday_date: &str) -> Result<RebalanceResult, AppError> {
        validate_iso_date(workday_date)?;
        let settings = self.load_settings()?;
        let config = self.get_local_ai_config()?;

        // Always compute a valid deterministic baseline first.
        let blocks = self.rebuild_schedule_for_date(workday_date, &settings)?;

        if !config.enabled {
            return Ok(RebalanceResult {
                source: "deterministic_fallback".to_string(),
                rationale: "Rebalanced deterministically (Local AI disabled).".to_string(),
                blocks: blocks.iter().map(ScheduleBlockDto::from).collect(),
            });
        }

        let rebalancer_skill = self
            .skill_repo
            .get("rebalancer")?
            .map(skill_from_record)
            .filter(|s| s.is_enabled);
        let Some(skill) = rebalancer_skill else {
            return Ok(RebalanceResult {
                source: "deterministic_fallback".to_string(),
                rationale: "Rebalanced deterministically (rebalancer skill disabled).".to_string(),
                blocks: blocks.iter().map(ScheduleBlockDto::from).collect(),
            });
        };

        let date = NaiveDate::parse_from_str(workday_date, "%Y-%m-%d")
            .map_err(|_| AppError::Validation(format!("invalid date: {workday_date}")))?;
        let midnight = Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN));
        let day_start = parse_hh_mm("start_time", &settings.start_time)?;
        let day_end = parse_hh_mm("end_time", &settings.end_time)?;

        let slots = self.list_slots_for_date(workday_date, false)?;
        let busy_slots: Vec<&CalendarSlot> = slots
            .iter()
            .filter(|s| !s.hidden_locally && s.status == CalendarSlotStatus::Busy)
            .collect();
        let mut busy_intervals: Vec<(i64, i64)> = busy_slots
            .iter()
            .map(|s| {
                (
                    (s.start_at - midnight).num_minutes(),
                    (s.end_at - midnight).num_minutes(),
                )
            })
            .filter(|&(s, e)| e > s)
            .collect();
        for b in &blocks {
            if b.source == BlockSource::Manual || b.status != BlockStatus::Planned {
                let s = (b.start_at - midnight).num_minutes();
                let e = (b.end_at - midnight).num_minutes();
                if e > s {
                    busy_intervals.push((s, e));
                }
            }
        }

        let anchor_blocks: Vec<&ScheduleBlock> = blocks
            .iter()
            .filter(|b| {
                b.status == BlockStatus::Planned
                    && matches!(
                        b.block_type,
                        BlockType::Lunch | BlockType::Coffee | BlockType::Snack
                    )
            })
            .collect();

        if anchor_blocks.is_empty() {
            return Ok(RebalanceResult {
                source: "deterministic_fallback".to_string(),
                rationale: "Rebalanced deterministically around busy meetings.".to_string(),
                blocks: blocks.iter().map(ScheduleBlockDto::from).collect(),
            });
        }

        let mut original_starts = BTreeMap::new();
        let mut displaced_blocks = Vec::new();
        for b in &anchor_blocks {
            let s_min = (b.start_at - midnight).num_minutes();
            let e_min = (b.end_at - midnight).num_minutes();
            let tol = if b.block_type == BlockType::Lunch {
                settings.lunch_tolerance_min
            } else {
                30
            };
            original_starts.insert(b.id.clone(), s_min);
            displaced_blocks.push(RebalanceDisplacedBlock {
                id: b.id.clone(),
                block_type: b.block_type.as_str().to_string(),
                duration_min: (e_min - s_min).max(0),
                tolerance_min: tol,
            });
        }

        let mut sorted_busy = busy_intervals.clone();
        sorted_busy.sort_by_key(|&(s, e)| (s, e));
        let mut cursor = day_start;
        let mut free_slots = Vec::new();
        for (bs, be) in &sorted_busy {
            let cs = (*bs).max(day_start);
            let ce = (*be).min(day_end);
            if cs > cursor {
                free_slots.push(RebalanceFreeSlot {
                    start: format_hh_mm(cursor),
                    end: format_hh_mm(cs),
                });
            }
            cursor = cursor.max(ce);
        }
        if cursor < day_end {
            free_slots.push(RebalanceFreeSlot {
                start: format_hh_mm(cursor),
                end: format_hh_mm(day_end),
            });
        }

        let new_meeting = busy_slots
            .first()
            .map(|s| RebalanceMeeting {
                start: format_hh_mm((s.start_at - midnight).num_minutes()),
                end: format_hh_mm((s.end_at - midnight).num_minutes()),
                title: s.title.clone(),
            })
            .unwrap_or(RebalanceMeeting {
                start: settings.start_time.clone(),
                end: settings.start_time.clone(),
                title: "not provided".to_string(),
            });

        let now_min = (self.clock.now_utc() - midnight)
            .num_minutes()
            .clamp(0, 1439);
        let request = RebalanceRequest {
            workday_end: settings.end_time.clone(),
            now: format_hh_mm(now_min),
            new_meeting,
            displaced_blocks,
            free_slots,
        };

        let router = match self.build_local_ai_router(&config, skill.temperature) {
            Ok(r) => r,
            Err(_) => {
                return Ok(RebalanceResult {
                    source: "deterministic_fallback".to_string(),
                    rationale:
                        "Rejected non-loopback Local AI endpoint; used deterministic scheduler."
                            .to_string(),
                    blocks: blocks.iter().map(ScheduleBlockDto::from).collect(),
                });
            }
        };

        match router
            .rebalance(
                &request,
                settings.locale,
                Some(&skill),
                &busy_intervals,
                day_start,
                day_end,
                &original_starts,
            )
            .await
        {
            LocalAiDecisionOutcome::LocalAi(resp) => {
                let mut shifted_anchors: Vec<ScheduleBlock> = Vec::new();
                for upd in &resp.updates {
                    if let (Ok(ns), Ok(ne)) = (
                        parse_hh_mm("new_start", &upd.new_start),
                        parse_hh_mm("new_end", &upd.new_end),
                    ) {
                        if let Some(orig) = blocks.iter().find(|b| b.id == upd.id) {
                            let mut moved = orig.clone();
                            moved.start_at = midnight + Duration::minutes(ns);
                            moved.end_at = midnight + Duration::minutes(ne);
                            moved.source = BlockSource::LocalAi;
                            shifted_anchors.push(moved);
                        }
                    }
                }

                // Treat manual, non-planned, and AI-shifted anchors as fixed blocks and reflow remaining focus/breaks deterministically.
                let mut preserved: Vec<ScheduleBlock> = blocks
                    .iter()
                    .filter(|b| {
                        (b.source == BlockSource::Manual || b.status != BlockStatus::Planned)
                            && !shifted_anchors.iter().any(|s| s.id == b.id)
                    })
                    .cloned()
                    .collect();
                preserved.extend(shifted_anchors);

                let scheduled =
                    build_deterministic_schedule(workday_date, &settings, &slots, &preserved)?;
                let recs: Vec<ScheduleBlockRecord> = scheduled
                    .blocks
                    .iter()
                    .filter(|b| b.status == BlockStatus::Planned && b.source != BlockSource::Manual)
                    .map(block_to_record)
                    .collect();
                self.block_repo
                    .replace_deterministic_for_date(workday_date, &recs)?;
                let final_blocks = self.list_blocks_for_date(workday_date)?;

                Ok(RebalanceResult {
                    source: "local_ai".to_string(),
                    rationale: resp.rationale,
                    blocks: final_blocks.iter().map(ScheduleBlockDto::from).collect(),
                })
            }
            LocalAiDecisionOutcome::DeterministicFallback { reason } => Ok(RebalanceResult {
                source: "deterministic_fallback".to_string(),
                rationale: reason,
                blocks: blocks.iter().map(ScheduleBlockDto::from).collect(),
            }),
        }
    }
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
