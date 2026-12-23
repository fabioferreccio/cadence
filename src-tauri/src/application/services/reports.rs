use super::*;

impl CadenceAppService {
    pub fn get_daily_report(&self, workday_date: &str) -> Result<DailyReport, AppError> {
        validate_iso_date(workday_date)?;
        let settings = self.load_settings()?;
        let overtime_sum: i64 = self
            .timecard_repo
            .list_overtime_logs(workday_date)?
            .iter()
            .map(|l| l.minutes_logged)
            .sum();
        let mut session = self
            .timecard_repo
            .get_session(workday_date)?
            .map(|rec| session_from_record(rec, &settings, overtime_sum));
        let wellness = self
            .timecard_repo
            .get_wellness(workday_date)?
            .map(|rec| wellness_snapshot_from_record(&rec));
        let blocks = self.list_blocks_for_date(workday_date)?;
        let cc = settings.country_code.trim().to_ascii_uppercase();
        let mut holidays: Vec<Holiday> = self
            .holiday_repo
            .find_for_date(workday_date, &cc)?
            .into_iter()
            .map(holiday_from_record)
            .collect();
        if let Some(time_off) = self.time_off_repo.find_for_date(workday_date)? {
            if time_off.kind == "half_day_off" {
                if let Some(ref mut s) = session {
                    s.target_work_min = settings.target_work_min() / 2;
                    s.balance_min = s.actual_work_min - s.target_work_min;
                }
            } else {
                holidays.push(Holiday {
                    date: workday_date.to_string(),
                    country_code: cc,
                    scope: HolidayScope::Custom,
                    name: time_off.label,
                    source: HolidaySource::Manual,
                });
            }
        }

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

        let mut sessions: Vec<WorkdaySession> = self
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

        let mut holidays: Vec<Holiday> = self
            .holiday_repo
            .list_for_month(year_month, &cc)?
            .into_iter()
            .map(holiday_from_record)
            .collect();
        let mut half_day_dates: HashSet<String> = HashSet::new();
        for entry in self.time_off_repo.list_all()? {
            if let (Ok(mut d), Ok(end)) = (
                NaiveDate::parse_from_str(&entry.start_date, "%Y-%m-%d"),
                NaiveDate::parse_from_str(&entry.end_date, "%Y-%m-%d"),
            ) {
                while d <= end {
                    let iso = d.format("%Y-%m-%d").to_string();
                    if iso.starts_with(year_month) {
                        if entry.kind == "half_day_off" {
                            half_day_dates.insert(iso);
                        } else {
                            holidays.push(Holiday {
                                date: iso,
                                country_code: cc.clone(),
                                scope: HolidayScope::Custom,
                                name: entry.label.clone(),
                                source: HolidaySource::Manual,
                            });
                        }
                    }
                    match d.succ_opt() {
                        Some(next) => d = next,
                        None => break,
                    }
                }
            }
        }
        if !half_day_dates.is_empty() {
            let half_target = settings.target_work_min() / 2;
            for s in &mut sessions {
                if half_day_dates.contains(&s.workday_date) {
                    s.target_work_min = half_target;
                    s.balance_min = s.actual_work_min - half_target;
                }
            }
        }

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
        self.invalidate_dnd_cache();
        let state = self.get_bootstrap_state()?;

        Ok(BackupImportResult {
            mode: planned.mode,
            restored_sections: planned.restored_sections,
            warnings: planned.warnings,
            state,
        })
    }

    // --- v0.2.0 Holidays ---

    pub fn get_workday_map(&self, year_month: &str) -> Result<WorkdayMap, AppError> {
        validate_year_month(year_month)?;
        let today = self.clock.today_date();
        let now_wall = self.clock.local_wall_now();
        let settings = self.load_settings()?;

        let tracking_start_date = self
            .pref_repo
            .get(PREF_TRACKING_START_DATE)?
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        let first_recorded_date = self.timecard_repo.first_recorded_session_date()?;

        let session_recs = self.timecard_repo.list_sessions_for_month(year_month)?;
        let sessions: Vec<WorkdaySession> = session_recs
            .into_iter()
            .map(|r| {
                let mut s = session_from_record(r, &settings, 0);
                if s.workday_date == today {
                    let live = s.live_worked_min(now_wall);
                    s.actual_work_min = live;
                    s.balance_min = live - s.target_work_min;
                }
                s
            })
            .collect();

        let year: i32 = year_month[0..4].parse().unwrap_or(2026);
        let cc = settings.country_code.trim().to_ascii_uppercase();
        let holidays: Vec<Holiday> = self
            .holiday_repo
            .list_for_year(year, &cc)?
            .into_iter()
            .map(holiday_from_record)
            .collect();

        let time_offs: Vec<TimeOffRange> = self
            .time_off_repo
            .list_all()?
            .into_iter()
            .map(|t| TimeOffRange {
                kind: t.kind,
                start_date: t.start_date,
                end_date: t.end_date,
                label: t.label,
            })
            .collect();

        // Count visible busy meetings per day in the month.
        let month_start = format!("{year_month}-01T00:00:00Z");
        let month_num: u32 = year_month[5..7].parse().unwrap_or(1);
        let (next_y, next_m) = if month_num == 12 {
            (year + 1, 1)
        } else {
            (year, month_num + 1)
        };
        let month_end = format!("{next_y:04}-{next_m:02}-01T00:00:00Z");
        let month_slots = self
            .slot_repo
            .list_for_range(&month_start, &month_end, false)?;
        let mut meeting_counts: BTreeMap<String, usize> = BTreeMap::new();
        for slot in month_slots {
            if slot.status == "busy" && slot.start_at.len() >= 10 {
                let d = slot.start_at[0..10].to_string();
                *meeting_counts.entry(d).or_insert(0) += 1;
            }
        }

        let map = build_workday_map(
            year_month,
            &today,
            tracking_start_date.as_deref(),
            first_recorded_date.as_deref(),
            &settings,
            &sessions,
            &holidays,
            &time_offs,
            &meeting_counts,
        )?;
        Ok(map)
    }

    pub fn set_tracking_start_date(&self, date: Option<String>) -> Result<WorkdayMap, AppError> {
        let cleaned = date.map(|s| s.trim().to_string()).filter(|s| !s.is_empty());
        if let Some(ref d) = cleaned {
            validate_iso_date(d)?;
            self.pref_repo.set(PREF_TRACKING_START_DATE, d)?;
        } else {
            self.pref_repo.set(PREF_TRACKING_START_DATE, "")?;
        }
        let today = self.clock.today_date();
        let year_month = &today[0..7];
        self.get_workday_map(year_month)
    }
}
