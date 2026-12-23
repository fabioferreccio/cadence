use super::*;

impl CadenceAppService {
    pub fn punch_timecard(&self, punch: TimecardPunch) -> Result<WorkdaySessionDto, AppError> {
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let now_wall = self.clock.local_wall_now();
        let now_utc = self.clock.now_utc();
        let mono = self.clock.monotonic_secs();

        let mut session = self.ensure_today_session(&today, &settings)?;
        session.apply_punch(punch, now_wall, &settings)?;
        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;

        if settings.auto_orchestrate_workday {
            self.orchestrate_workday_for_punch(punch, &today, now_wall, mono, now_utc)?;
        }

        let mut dto = WorkdaySessionDto::from(&session);
        let live_worked = session.live_worked_min(now_wall);
        dto.actual_work_min = live_worked;
        dto.balance_min = live_worked - session.target_work_min;
        Ok(dto)
    }

    fn orchestrate_workday_for_punch(
        &self,
        punch: TimecardPunch,
        today: &str,
        now_wall: DateTime<Utc>,
        mono: u64,
        now_utc: DateTime<Utc>,
    ) -> Result<(), AppError> {
        match punch {
            TimecardPunch::ClockIn => {
                let blocks = self.list_blocks_for_date(today)?;
                for b in &blocks {
                    if b.status == BlockStatus::Planned
                        && b.block_type != BlockType::Meeting
                        && b.end_at <= now_wall
                    {
                        let _ = self.block_repo.update_status(&b.id, "skipped")?;
                    }
                }
                let updated = self.list_blocks_for_date(today)?;
                if let Some(focus) = updated.iter().find(|b| {
                    b.status == BlockStatus::Planned
                        && matches!(b.block_type, BlockType::Pomodoro | BlockType::Triage)
                }) {
                    let hint = Self::next_hint_after(&updated, &focus.id);
                    let _ = self.block_repo.update_status(&focus.id, "active")?;
                    let mut rt = self.runtime.lock().map_err(|_| {
                        AppError::Provider("runtime state lock poisoned".to_string())
                    })?;
                    rt.timer.load_block(focus, hint);
                    let _ = rt
                        .timer
                        .apply_action(TimerAction::Start, None, mono, now_utc);
                }
            }
            TimecardPunch::LunchOut => {
                let blocks = self.list_blocks_for_date(today)?;
                let mut rt = self
                    .runtime
                    .lock()
                    .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
                if rt.timer.snapshot().state == TimerRunState::Running {
                    let _ = rt
                        .timer
                        .apply_action(TimerAction::Pause, None, mono, now_utc);
                }
                if let Some(lunch) = blocks
                    .iter()
                    .find(|b| b.block_type == BlockType::Lunch && b.status == BlockStatus::Planned)
                {
                    let hint = Self::next_hint_after(&blocks, &lunch.id);
                    rt.timer.load_block(lunch, hint);
                }
            }
            TimecardPunch::LunchIn => {
                let blocks = self.list_blocks_for_date(today)?;
                for b in &blocks {
                    if matches!(b.status, BlockStatus::Planned | BlockStatus::Active)
                        && b.block_type != BlockType::Meeting
                    {
                        if b.block_type == BlockType::Lunch {
                            let _ = self.block_repo.update_status(&b.id, "completed")?;
                        } else if b.end_at <= now_wall {
                            let _ = self.block_repo.update_status(&b.id, "skipped")?;
                        }
                    }
                }
                let updated = self.list_blocks_for_date(today)?;
                if let Some(focus) = updated.iter().find(|b| {
                    b.status == BlockStatus::Planned
                        && matches!(b.block_type, BlockType::Pomodoro | BlockType::Triage)
                }) {
                    let hint = Self::next_hint_after(&updated, &focus.id);
                    let _ = self.block_repo.update_status(&focus.id, "active")?;
                    let mut rt = self.runtime.lock().map_err(|_| {
                        AppError::Provider("runtime state lock poisoned".to_string())
                    })?;
                    rt.timer.load_block(focus, hint);
                    let _ = rt
                        .timer
                        .apply_action(TimerAction::Start, None, mono, now_utc);
                }
            }
            TimecardPunch::ClockOut => {
                let mut rt = self
                    .runtime
                    .lock()
                    .map_err(|_| AppError::Provider("runtime state lock poisoned".to_string()))?;
                rt.timer.clear_block();
            }
            TimecardPunch::Reopen => {}
        }
        Ok(())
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

    pub fn revoke_overtime(&self, id: &str) -> Result<WorkdaySessionDto, AppError> {
        let trimmed = id.trim();
        if trimmed.is_empty() {
            return Err(AppError::Validation(
                "overtime log id is required".to_string(),
            ));
        }
        let affected = self.timecard_repo.delete_overtime_log(trimmed)?;
        if affected == 0 {
            return Err(AppError::NotFound(format!("overtime log '{trimmed}'")));
        }
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let session = self.ensure_today_session(&today, &settings)?;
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

    pub fn adjust_timecard(
        &self,
        input: AdjustTimecardInput,
    ) -> Result<WorkdaySessionDto, AppError> {
        validate_iso_date(&input.workday_date)?;
        let today = self.clock.today_date();
        let settings = self.load_settings()?;
        let target_date = NaiveDate::parse_from_str(&input.workday_date, "%Y-%m-%d")
            .map_err(|_| AppError::Validation(format!("invalid date: {}", input.workday_date)))?;
        let midnight = Utc.from_utc_datetime(&target_date.and_time(NaiveTime::MIN));

        let parse_opt = |field: &str,
                         raw: Option<String>|
         -> Result<Option<DateTime<Utc>>, AppError> {
            match raw {
                None => Ok(None),
                Some(s) => {
                    let trimmed = s.trim();
                    if trimmed.is_empty() {
                        return Ok(None);
                    }
                    if let Some(dt) = parse_utc_iso(trimmed) {
                        return Ok(Some(dt));
                    }
                    // Accept HH:MM or HH:MM:SS wall-clock time on input.workday_date.
                    let hh_mm = if trimmed.len() == 8
                        && trimmed.as_bytes()[2] == b':'
                        && trimmed.as_bytes()[5] == b':'
                        && trimmed[6..8].bytes().all(|b| b.is_ascii_digit())
                    {
                        &trimmed[0..5]
                    } else {
                        trimmed
                    };
                    let mins = parse_hh_mm(field, hh_mm)
                        .map_err(|_| AppError::Validation(format!("invalid {field} timestamp")))?;
                    Ok(Some(midnight + Duration::minutes(mins)))
                }
            }
        };

        let clock_in = parse_opt("clock_in", input.clock_in)?;
        let lunch_out = parse_opt("lunch_out", input.lunch_out)?;
        let lunch_in = parse_opt("lunch_in", input.lunch_in)?;
        let clock_out = parse_opt("clock_out", input.clock_out)?;

        let overtime_sum: i64 = self
            .timecard_repo
            .list_overtime_logs(&input.workday_date)?
            .iter()
            .map(|l| l.minutes_logged)
            .sum();

        let mut session = match self.timecard_repo.get_session(&input.workday_date)? {
            Some(rec) => session_from_record(rec, &settings, overtime_sum),
            None => WorkdaySession::new_for_date(input.workday_date.clone(), &settings),
        };

        let now_wall = self.clock.local_wall_now();
        session.apply_manual_adjustment(
            &today,
            clock_in,
            lunch_out,
            lunch_in,
            clock_out,
            input.reason,
            now_wall,
            &settings,
        )?;

        let weekday = target_date.weekday().number_from_monday() as u8;
        let is_non_workday = !settings.is_workday(weekday);
        let is_holiday = self
            .find_holiday_for_date(&input.workday_date, &settings.country_code)?
            .is_some();
        let time_off = self.time_off_repo.find_for_date(&input.workday_date)?;
        let is_full_day_time_off = time_off
            .as_ref()
            .map(|t| t.kind != "half_day_off")
            .unwrap_or(false);
        let is_half_day_off = time_off
            .as_ref()
            .map(|t| t.kind == "half_day_off")
            .unwrap_or(false);
        if is_non_workday || is_holiday || is_full_day_time_off {
            session.target_work_min = 0;
            session.balance_min = session.actual_work_min;
            session.recompute_expected_exit(&settings);
        } else if is_half_day_off {
            session.target_work_min = settings.target_work_min() / 2;
            session.balance_min = session.actual_work_min - session.target_work_min;
            session.recompute_expected_exit(&settings);
        }

        self.timecard_repo
            .upsert_session(&session_to_record(&session))?;
        Ok(WorkdaySessionDto::from(&session))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::application::ports::{AuthStatus, BoxFuture, FetchedCalendarEvent};

    struct FakeClock {
        now: DateTime<Utc>,
    }
    impl ClockPort for FakeClock {
        fn now_utc(&self) -> DateTime<Utc> {
            self.now
        }
        fn local_wall_now(&self) -> DateTime<Utc> {
            self.now
        }
        fn today_date(&self) -> String {
            self.now.format("%Y-%m-%d").to_string()
        }
        fn monotonic_secs(&self) -> u64 {
            1000
        }
    }

    struct NoopSecretStore;
    impl SecretStore for NoopSecretStore {
        fn set_secret(&self, _key: &str, _value: &str) -> Result<(), AppError> {
            Ok(())
        }
        fn get_secret(&self, _key: &str) -> Result<Option<String>, AppError> {
            Ok(None)
        }
        fn delete_secret(&self, _key: &str) -> Result<(), AppError> {
            Ok(())
        }
    }

    struct NoopCalendarProvider;
    impl CalendarProvider for NoopCalendarProvider {
        fn authenticate<'a>(
            &'a self,
            _account_id: &'a str,
        ) -> BoxFuture<'a, Result<AuthStatus, AppError>> {
            Box::pin(async { Ok(AuthStatus::Connected) })
        }

        fn fetch_events<'a>(
            &'a self,
            _account_id: &'a str,
            _base_url: Option<&'a str>,
            _start: DateTime<Utc>,
            _end: DateTime<Utc>,
        ) -> BoxFuture<'a, Result<Vec<FetchedCalendarEvent>, AppError>> {
            Box::pin(async { Ok(Vec::new()) })
        }
    }

    fn make_service(iso_now: &str) -> CadenceAppService {
        let db = Database::open_in_memory().expect("in-memory db");
        let now = DateTime::parse_from_rfc3339(iso_now)
            .expect("valid rfc3339")
            .with_timezone(&Utc);
        let clock: Arc<dyn ClockPort> = Arc::new(FakeClock { now });
        let secrets: Arc<dyn SecretStore> = Arc::new(NoopSecretStore);
        let cal: Arc<dyn CalendarProvider> = Arc::new(NoopCalendarProvider);
        CadenceAppService::new(db, clock, secrets, cal.clone(), cal.clone(), cal, 10)
            .expect("service init")
    }

    #[test]
    fn half_day_off_keeps_alerts_active_and_halves_adjust_timecard_target() {
        let svc = make_service("2026-12-10T10:00:00Z"); // Thursday
        svc.save_time_off(SaveTimeOffInput {
            id: None,
            kind: "half_day_off".to_string(),
            start_date: "2026-12-10".to_string(),
            end_date: "2026-12-10".to_string(),
            label: "Dentist Afternoon".to_string(),
        })
        .expect("save half_day_off");

        let boot = svc.get_bootstrap_state().expect("bootstrap");
        assert!(!boot.is_holiday_today);
        assert!(!boot.dnd.suppress_tier2_tier3);
        assert_eq!(boot.session.target_work_min, 240);

        let adjusted = svc
            .adjust_timecard(AdjustTimecardInput {
                workday_date: "2026-12-10".to_string(),
                clock_in: Some("08:00".to_string()),
                lunch_out: None,
                lunch_in: None,
                clock_out: Some("12:00".to_string()),
                reason: Some("Worked morning half-day".to_string()),
            })
            .expect("adjust_timecard");
        assert_eq!(adjusted.target_work_min, 240);
        assert_eq!(adjusted.actual_work_min, 240);
        assert_eq!(adjusted.balance_min, 0);
    }

    #[test]
    fn revoke_overtime_deletes_log_and_updates_authorized_minutes() {
        let svc = make_service("2026-12-10T17:30:00Z");
        let after_auth = svc
            .authorize_overtime(60, Some("Release deploy".to_string()))
            .expect("authorize_overtime");
        assert_eq!(after_auth.overtime_authorized_min, 60);

        let boot = svc.get_bootstrap_state().expect("bootstrap");
        assert_eq!(boot.overtime_logs.len(), 1);
        let log_id = boot.overtime_logs[0].id.clone();

        let after_revoke = svc.revoke_overtime(&log_id).expect("revoke_overtime");
        assert_eq!(after_revoke.overtime_authorized_min, 0);
        assert!(!after_revoke.overtime_exceeds_cap);

        let boot_after = svc.get_bootstrap_state().expect("bootstrap after revoke");
        assert!(boot_after.overtime_logs.is_empty());
    }
}
