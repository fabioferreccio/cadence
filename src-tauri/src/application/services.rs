use std::sync::{Arc, Mutex};

use chrono::{Duration, NaiveDate, NaiveTime, TimeZone, Utc};
use uuid::Uuid;

use crate::application::dto::{
    block_from_record, block_to_record, fmt_utc_iso, release_channel_from_version,
    session_from_record, session_to_record, settings_from_record, settings_to_record,
    slot_from_record, AccountAuthStatus, AccountDto, AccountProvider, BootstrapState,
    CalendarSlotDto, ConnectIcsInput, ConnectOAuthInput, DndStateDto, LocalEventDraft,
    MonitorRectDto, OvertimeLogDto, RuntimeMetricsDto, ScheduleBlockDto, SleepGapDetectedEvent,
    SyncStatusEvent, TimecardUpdatedEvent, TimerSnapshotDto, TimerTickEvent, WellnessDailyLogDto,
    WidgetBoundsDto, WorkdaySessionDto,
};
use crate::application::error::AppError;
use crate::application::ports::{CalendarProvider, ClockPort, SecretStore};
use crate::domain::{
    build_deterministic_schedule, clamp_widget_position, compute_dnd_state, is_in_busy_meeting,
    parse_hh_mm, BlockSource, BlockStatus, BlockType, CalendarSlot, ScheduleBlock,
    SleepGapResolution, TickOutcome, TimecardPunch, TimerAction, TimerEngine, WorkdaySession,
    WorkdaySettings,
};
use crate::infrastructure::db::{
    AccountRecord, AccountRepo, CalendarSlotRecord, CalendarSlotRepo, Database, OvertimeLogRecord,
    ScheduleBlockRecord, ScheduleBlockRepo, SettingsRepo, TimecardRepo, UiPrefRepo,
    WellnessDailyLogRecord,
};

const PREF_ONBOARDING_COMPLETED: &str = "onboarding_completed";
const PREF_MANUAL_DND: &str = "manual_dnd";

struct RuntimeState {
    timer: TimerEngine,
    manual_dnd: bool,
    pending_sleep_gap: Option<SleepGapDetectedEvent>,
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

pub struct CadenceAppService {
    settings_repo: SettingsRepo,
    timecard_repo: TimecardRepo,
    account_repo: AccountRepo,
    slot_repo: CalendarSlotRepo,
    block_repo: ScheduleBlockRepo,
    pref_repo: UiPrefRepo,
    clock: Arc<dyn ClockPort>,
    secret_store: Arc<dyn SecretStore>,
    ics_provider: Arc<dyn CalendarProvider>,
    google_provider: Arc<dyn CalendarProvider>,
    outlook_provider: Arc<dyn CalendarProvider>,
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
        let manual_dnd = pref_repo
            .get(PREF_MANUAL_DND)?
            .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
            .unwrap_or(false);

        let mut timer = TimerEngine::new();
        timer.seed_clock(clock.monotonic_secs(), clock.now_utc());

        let service = Self {
            settings_repo: SettingsRepo::new(db.clone()),
            timecard_repo: TimecardRepo::new(db.clone()),
            account_repo: AccountRepo::new(db.clone()),
            slot_repo: CalendarSlotRepo::new(db.clone()),
            block_repo: ScheduleBlockRepo::new(db),
            pref_repo,
            clock,
            secret_store,
            ics_provider,
            google_provider,
            outlook_provider,
            startup_ms,
            runtime: Mutex::new(RuntimeState {
                timer,
                manual_dnd,
                pending_sleep_gap: None,
            }),
        };

        // Ensure today's baseline schedule and session exist, then load initial block into timer.
        let today = service.clock.today_date();
        let settings = service.load_settings()?;
        let _ = service.ensure_today_session(&today, &settings)?;
        let _ = service.ensure_today_wellness(&today, &settings)?;
        let blocks = service.rebuild_schedule_for_date(&today, &settings)?;
        service.load_initial_timer_block(&blocks)?;

        Ok(service)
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

    fn compute_dnd_now(
        &self,
        settings: &WorkdaySettings,
        manual_enabled: bool,
    ) -> Result<DndStateDto, AppError> {
        let today = self.clock.today_date();
        let slots = self.list_slots_for_date(&today, false)?;
        let in_busy = is_in_busy_meeting(&slots, self.clock.now_utc());
        Ok(compute_dnd_state(
            manual_enabled,
            in_busy,
            settings.auto_dnd_meetings,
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

        let (timer, manual_dnd, pending_sleep_gap) = {
            let rt = self
                .runtime
                .lock()
                .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
            (
                rt.timer.snapshot(),
                rt.manual_dnd,
                rt.pending_sleep_gap.clone(),
            )
        };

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
