use super::*;

impl CadenceAppService {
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

    pub fn move_schedule_block(
        &self,
        block_id: &str,
        new_start_time: &str,
    ) -> Result<Vec<ScheduleBlockDto>, AppError> {
        let block = self
            .block_repo
            .get_by_id(block_id)?
            .ok_or_else(|| AppError::NotFound(format!("schedule block '{block_id}'")))?;

        if block.block_type == "meeting" && block.calendar_slot_id.is_some() {
            return Err(AppError::Validation(
                "external calendar meetings cannot be moved locally".to_string(),
            ));
        }

        let start_min = parse_hh_mm("new_start_time", new_start_time)?;
        let old_start = parse_utc_iso(&block.start_at).ok_or_else(|| {
            AppError::Validation(format!("invalid block start_at: {}", block.start_at))
        })?;
        let old_end = parse_utc_iso(&block.end_at).ok_or_else(|| {
            AppError::Validation(format!("invalid block end_at: {}", block.end_at))
        })?;
        let dur_min = (old_end - old_start).num_minutes().max(5);

        let date = NaiveDate::parse_from_str(&block.workday_date, "%Y-%m-%d").map_err(|_| {
            AppError::Validation(format!("invalid workday_date: {}", block.workday_date))
        })?;
        let midnight = Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN));
        let new_start_at = midnight + Duration::minutes(start_min);
        let new_end_at = new_start_at + Duration::minutes(dur_min);

        self.block_repo.update_window(
            block_id,
            &fmt_utc_iso(new_start_at),
            &fmt_utc_iso(new_end_at),
            "manual",
        )?;

        let blocks = self.list_blocks_for_date(&block.workday_date)?;
        Ok(blocks.iter().map(ScheduleBlockDto::from).collect())
    }

    pub fn delete_schedule_block(&self, block_id: &str) -> Result<Vec<ScheduleBlockDto>, AppError> {
        let block = self
            .block_repo
            .get_by_id(block_id)?
            .ok_or_else(|| AppError::NotFound(format!("schedule block '{block_id}'")))?;

        if block.block_type == "meeting" && block.calendar_slot_id.is_some() {
            return Err(AppError::Validation(
                "external calendar meetings cannot be deleted locally; hide the calendar slot instead"
                    .to_string(),
            ));
        }

        self.block_repo.delete_by_id(block_id)?;

        let blocks = self.list_blocks_for_date(&block.workday_date)?;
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
        self.invalidate_dnd_cache();
        self.get_bootstrap_state()
    }

    pub(super) async fn sync_single_account(&self, account: &AccountRecord) -> SyncStatusEvent {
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
        self.invalidate_dnd_cache();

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

    // --- v0.3.0 PAT Integrations, Opt-In Calendar Writes, Demands & Tasks ---

    pub async fn create_external_event(
        &self,
        draft: ExternalCalendarEventDraft,
    ) -> Result<CalendarSlotDto, AppError> {
        let title = draft.title.trim();
        if title.is_empty() {
            return Err(AppError::Validation(
                "event title cannot be empty".to_string(),
            ));
        }
        if !(1..=720).contains(&draft.duration_min) {
            return Err(AppError::Validation(
                "duration_min must be between 1 and 720".to_string(),
            ));
        }
        let account = self
            .account_repo
            .get(&draft.account_id)?
            .ok_or_else(|| AppError::NotFound(format!("account '{}'", draft.account_id)))?;

        if !self.account_repo.is_write_enabled(&account.id)? {
            return Err(AppError::Validation(
                "opt-in calendar write scope is disabled for this account".to_string(),
            ));
        }

        let provider = match account.provider.as_str() {
            "google_calendar" => &self.google_provider,
            "outlook" => &self.outlook_provider,
            other => {
                return Err(AppError::Validation(format!(
                    "provider '{other}' does not support external event creation"
                )));
            }
        };

        let date = NaiveDate::parse_from_str(&draft.workday_date, "%Y-%m-%d")
            .map_err(|_| AppError::Validation(format!("invalid date: {}", draft.workday_date)))?;
        let start_min = parse_hh_mm("start_time", &draft.start_time)?;
        let midnight = Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN));
        let start_at = midnight + Duration::minutes(start_min);
        let end_at = start_at + Duration::minutes(draft.duration_min);

        let port_draft = ExternalEventDraft {
            title: title.to_string(),
            start_at,
            end_at,
        };
        let created = provider.create_event(&account.id, &port_draft).await?;

        let slot_id = format!("slot-{}", Uuid::new_v4());
        let record = CalendarSlotRecord {
            id: slot_id,
            account_id: account.id.clone(),
            external_id: created.external_id,
            title: created.title,
            start_at: fmt_utc_iso(created.start_at),
            end_at: fmt_utc_iso(created.end_at),
            status: created.status.as_str().to_string(),
            rsvp_status: created.rsvp_status.as_str().to_string(),
            hidden_locally: false,
        };
        self.slot_repo.upsert(&record)?;

        let settings = self.load_settings()?;
        let _ = self.rebuild_schedule_for_date(&draft.workday_date, &settings)?;

        let slot = slot_from_record(record)
            .ok_or_else(|| AppError::Provider("failed to convert created slot".to_string()))?;
        Ok(CalendarSlotDto::from(&slot))
    }

    pub async fn respond_to_calendar_event(
        &self,
        input: RsvpCalendarInput,
    ) -> Result<RsvpCalendarResultDto, AppError> {
        let all_slots =
            self.slot_repo
                .list_for_range("1970-01-01T00:00:00Z", "2999-12-31T23:59:59Z", true)?;
        let mut slot = all_slots
            .into_iter()
            .find(|s| s.id == input.slot_id)
            .ok_or_else(|| AppError::NotFound(format!("calendar slot '{}'", input.slot_id)))?;

        let rsvp_status = match input.rsvp {
            RsvpChoice::Accepted => RsvpStatus::Accepted,
            RsvpChoice::Declined => RsvpStatus::Declined,
            RsvpChoice::Tentative => RsvpStatus::Tentative,
        };

        let mut external_synced = false;
        if input.notify_organizer {
            if !self.account_repo.is_write_enabled(&slot.account_id)? {
                return Err(AppError::Validation(
                    "opt-in calendar write scope is disabled for this account".to_string(),
                ));
            }
            let account = self
                .account_repo
                .get(&slot.account_id)?
                .ok_or_else(|| AppError::NotFound(format!("account '{}'", slot.account_id)))?;
            let provider = match account.provider.as_str() {
                "google_calendar" => &self.google_provider,
                "outlook" => &self.outlook_provider,
                other => {
                    return Err(AppError::Validation(format!(
                        "provider '{other}' does not support external RSVP"
                    )));
                }
            };
            provider
                .respond_to_event(&account.id, &slot.external_id, input.rsvp, true)
                .await?;
            external_synced = true;
        }

        slot.rsvp_status = rsvp_status.as_str().to_string();
        self.slot_repo.upsert(&slot)?;

        Ok(RsvpCalendarResultDto {
            slot_id: slot.id,
            rsvp_status,
            notified_organizer: input.notify_organizer,
            external_synced,
        })
    }

    pub fn get_day_overview(&self, workday_date: &str) -> Result<DayOverviewDto, AppError> {
        validate_iso_date(workday_date)?;
        let today = self.clock.today_date();
        let is_today = workday_date == today;
        let settings = self.load_settings()?;
        let date = NaiveDate::parse_from_str(workday_date, "%Y-%m-%d")
            .map_err(|_| AppError::Validation(format!("invalid date: {workday_date}")))?;
        let weekday = date.weekday().number_from_monday() as u8;
        let is_workday = settings.is_workday(weekday);

        let holiday = self.find_holiday_for_date(workday_date, &settings.country_code)?;
        let time_off = self.time_off_repo.find_for_date(workday_date)?;
        let is_full_day_time_off = time_off
            .as_ref()
            .map(|t| t.kind != "half_day_off")
            .unwrap_or(false);
        let is_half_day_off = time_off
            .as_ref()
            .map(|t| t.kind == "half_day_off")
            .unwrap_or(false);
        let is_holiday = holiday.is_some() || is_full_day_time_off;
        let holiday_name = holiday
            .as_ref()
            .map(|h| h.name.clone())
            .or_else(|| time_off.as_ref().map(|t| t.label.clone()));
        let time_off_kind = time_off.map(|t| t.kind);

        let overtime_sum: i64 = self
            .timecard_repo
            .list_overtime_logs(workday_date)?
            .iter()
            .map(|l| l.minutes_logged)
            .sum();

        let now_wall = self.clock.local_wall_now();
        let mut session = match self.timecard_repo.get_session(workday_date)? {
            Some(rec) => session_from_record(rec, &settings, overtime_sum),
            None => {
                let mut s = WorkdaySession::new_for_date(workday_date.to_string(), &settings);
                if !is_workday || is_holiday {
                    s.target_work_min = 0;
                    s.balance_min = 0;
                } else if is_half_day_off {
                    s.target_work_min = settings.target_work_min() / 2;
                    s.balance_min = 0;
                }
                s
            }
        };
        if is_half_day_off && is_workday && !is_holiday {
            session.target_work_min = settings.target_work_min() / 2;
            session.balance_min = session.actual_work_min - session.target_work_min;
        }
        if is_today {
            let live_worked = session.live_worked_min(now_wall);
            session.actual_work_min = live_worked;
            session.balance_min = live_worked - session.target_work_min;
        }

        let slots_domain = self.list_slots_for_date(workday_date, true)?;
        let calendar_slots: Vec<CalendarSlotDto> =
            slots_domain.iter().map(CalendarSlotDto::from).collect();

        let existing_blocks = self.list_blocks_for_date(workday_date)?;
        let blocks_domain = if existing_blocks.is_empty() && workday_date >= today.as_str() {
            let visible_slots: Vec<CalendarSlot> = slots_domain
                .into_iter()
                .filter(|s| !s.hidden_locally)
                .collect();
            build_deterministic_schedule(workday_date, &settings, &visible_slots, &[])?.blocks
        } else {
            existing_blocks
        };
        let blocks: Vec<ScheduleBlockDto> =
            blocks_domain.iter().map(ScheduleBlockDto::from).collect();

        Ok(DayOverviewDto {
            workday_date: workday_date.to_string(),
            is_today,
            is_workday,
            is_holiday,
            holiday_name,
            time_off_kind,
            session: WorkdaySessionDto::from(&session),
            calendar_slots,
            blocks,
        })
    }
}
