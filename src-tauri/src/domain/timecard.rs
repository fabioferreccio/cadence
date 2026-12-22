use chrono::{DateTime, Duration, NaiveDate, NaiveTime, TimeZone, Utc};
use serde::{Deserialize, Serialize};
use std::str::FromStr;

use crate::domain::error::DomainError;
use crate::domain::settings::{parse_hh_mm, WorkdaySettings};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum WorkdayStatus {
    NotStarted,
    Working,
    Lunch,
    Ended,
}

impl WorkdayStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::NotStarted => "not_started",
            Self::Working => "working",
            Self::Lunch => "lunch",
            Self::Ended => "ended",
        }
    }
}

impl FromStr for WorkdayStatus {
    type Err = DomainError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "not_started" => Ok(Self::NotStarted),
            "working" => Ok(Self::Working),
            "lunch" => Ok(Self::Lunch),
            "ended" => Ok(Self::Ended),
            other => Err(DomainError::InvalidPunchTransition {
                from: other.to_string(),
                punch: "parse".to_string(),
            }),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TimecardPunch {
    ClockIn,
    LunchOut,
    LunchIn,
    ClockOut,
    Reopen,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum SleepGapResolution {
    LunchOrBreak,
    OfflineWork,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct OvertimeLog {
    pub id: String,
    pub workday_date: String,
    pub started_at: DateTime<Utc>,
    pub ended_at: Option<DateTime<Utc>>,
    pub minutes_logged: i64,
    pub reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WorkdaySession {
    pub workday_date: String,
    pub status: WorkdayStatus,
    pub clock_in_at: Option<DateTime<Utc>>,
    pub lunch_out_at: Option<DateTime<Utc>>,
    pub lunch_in_at: Option<DateTime<Utc>>,
    pub clock_out_at: Option<DateTime<Utc>>,
    pub target_work_min: i64,
    pub actual_work_min: i64,
    pub lunch_delta_min: i64,
    pub sleep_gap_min: i64,
    pub balance_min: i64,
    pub expected_exit_at: Option<DateTime<Utc>>,
    pub lunch_actual_min: i64,
    pub overtime_authorized_min: i64,
    pub overtime_exceeds_cap: bool,
    #[serde(default)]
    pub adjustment_reason: Option<String>,
}

fn default_end_utc(workday_date: &str, settings: &WorkdaySettings) -> Option<DateTime<Utc>> {
    let date = NaiveDate::parse_from_str(workday_date, "%Y-%m-%d").ok()?;
    let end_min = parse_hh_mm("end_time", &settings.end_time).ok()?;
    let time = NaiveTime::from_hms_opt((end_min / 60) as u32, (end_min % 60) as u32, 0)?;
    Some(Utc.from_utc_datetime(&date.and_time(time)))
}

impl WorkdaySession {
    pub fn new_for_date(workday_date: String, settings: &WorkdaySettings) -> Self {
        let target_work_min = settings.target_work_min();
        let expected_exit_at = default_end_utc(&workday_date, settings);
        Self {
            workday_date,
            status: WorkdayStatus::NotStarted,
            clock_in_at: None,
            lunch_out_at: None,
            lunch_in_at: None,
            clock_out_at: None,
            target_work_min,
            actual_work_min: 0,
            lunch_delta_min: 0,
            sleep_gap_min: 0,
            balance_min: -target_work_min,
            expected_exit_at,
            lunch_actual_min: 0,
            overtime_authorized_min: 0,
            overtime_exceeds_cap: false,
            adjustment_reason: None,
        }
    }

    pub fn live_worked_min(&self, now_wall: DateTime<Utc>) -> i64 {
        match self.status {
            WorkdayStatus::Working => {
                if let Some(clock_in) = self.clock_in_at {
                    let elapsed = (now_wall - clock_in).num_minutes().max(0);
                    (elapsed - self.lunch_actual_min).max(0)
                } else {
                    self.actual_work_min
                }
            }
            WorkdayStatus::Lunch => {
                if let (Some(clock_in), Some(lunch_out)) = (self.clock_in_at, self.lunch_out_at) {
                    (lunch_out - clock_in).num_minutes().max(0)
                } else {
                    self.actual_work_min
                }
            }
            WorkdayStatus::NotStarted | WorkdayStatus::Ended => self.actual_work_min,
        }
    }

    pub fn recompute_expected_exit(&mut self, settings: &WorkdaySettings) {
        let overrun = self.lunch_delta_min.max(0);
        if let Some(clock_in) = self.clock_in_at {
            self.expected_exit_at = Some(
                clock_in
                    + Duration::minutes(
                        self.target_work_min + settings.lunch_duration_min + overrun,
                    ),
            );
        } else {
            self.expected_exit_at = default_end_utc(&self.workday_date, settings)
                .map(|end| end + Duration::minutes(overrun));
        }
    }

    pub fn recompute_live(&mut self, now_utc: DateTime<Utc>, settings: &WorkdaySettings) {
        self.target_work_min = settings.target_work_min();

        let punched_lunch = match (self.lunch_out_at, self.lunch_in_at) {
            (Some(out_at), Some(in_at)) => (in_at - out_at).num_minutes().max(0),
            (Some(out_at), None) if self.status == WorkdayStatus::Lunch => {
                (now_utc - out_at).num_minutes().max(0)
            }
            _ => self.lunch_actual_min,
        };

        // Keep any previously recorded break/lunch sleep-gap additions if larger than punched span.
        if self.lunch_out_at.is_some() && self.lunch_in_at.is_some() {
            self.lunch_actual_min = punched_lunch.max(self.lunch_actual_min);
        } else if self.status == WorkdayStatus::Lunch && self.lunch_out_at.is_some() {
            self.lunch_actual_min = punched_lunch;
        }

        if self.lunch_in_at.is_some() || self.lunch_actual_min > 0 {
            self.lunch_delta_min = self.lunch_actual_min - settings.lunch_duration_min;
        } else {
            self.lunch_delta_min = 0;
        }

        if let Some(clock_in) = self.clock_in_at {
            let end_ref = match self.status {
                WorkdayStatus::Ended => self.clock_out_at.unwrap_or(now_utc),
                _ => now_utc,
            };
            let elapsed = (end_ref - clock_in).num_minutes().max(0);
            let worked = (elapsed - self.lunch_actual_min).max(0);
            self.actual_work_min = worked;
        }

        self.balance_min = self.actual_work_min - self.target_work_min;
        self.overtime_exceeds_cap = self.overtime_authorized_min > settings.max_overtime_min;
        self.recompute_expected_exit(settings);
    }

    pub fn apply_punch(
        &mut self,
        punch: TimecardPunch,
        now_utc: DateTime<Utc>,
        settings: &WorkdaySettings,
    ) -> Result<(), DomainError> {
        self.target_work_min = settings.target_work_min();
        match punch {
            TimecardPunch::ClockIn => {
                self.status = WorkdayStatus::Working;
                if self.clock_in_at.is_none() {
                    self.clock_in_at = Some(now_utc);
                }
                self.clock_out_at = None;
            }
            TimecardPunch::LunchOut => {
                if self.clock_in_at.is_none() {
                    self.clock_in_at = Some(now_utc);
                }
                self.status = WorkdayStatus::Lunch;
                self.lunch_out_at = Some(now_utc);
                self.lunch_in_at = None;
            }
            TimecardPunch::LunchIn => {
                let out_at = self.lunch_out_at.unwrap_or(now_utc);
                self.lunch_out_at = Some(out_at);
                self.lunch_in_at = Some(now_utc);
                self.status = WorkdayStatus::Working;
                let dur = (now_utc - out_at).num_minutes().max(0);
                self.lunch_actual_min = dur;
                self.lunch_delta_min = dur - settings.lunch_duration_min;
            }
            TimecardPunch::ClockOut => {
                if self.clock_in_at.is_none() {
                    self.clock_in_at = Some(now_utc);
                }
                if self.status == WorkdayStatus::Lunch && self.lunch_in_at.is_none() {
                    if let Some(out_at) = self.lunch_out_at {
                        let dur = (now_utc - out_at).num_minutes().max(0);
                        self.lunch_in_at = Some(now_utc);
                        self.lunch_actual_min = dur;
                        self.lunch_delta_min = dur - settings.lunch_duration_min;
                    }
                }
                self.status = WorkdayStatus::Ended;
                self.clock_out_at = Some(now_utc);
            }
            TimecardPunch::Reopen => {
                if self.status != WorkdayStatus::Ended {
                    return Err(DomainError::InvalidPunchTransition {
                        from: self.status.as_str().to_string(),
                        punch: "reopen".to_string(),
                    });
                }
                self.status = WorkdayStatus::Working;
                self.clock_out_at = None;
            }
        }

        self.recompute_live(now_utc, settings);
        Ok(())
    }

    #[allow(clippy::too_many_arguments)]
    pub fn apply_manual_adjustment(
        &mut self,
        today_date: &str,
        clock_in: Option<DateTime<Utc>>,
        lunch_out: Option<DateTime<Utc>>,
        lunch_in: Option<DateTime<Utc>>,
        clock_out: Option<DateTime<Utc>>,
        reason: Option<String>,
        now_utc: DateTime<Utc>,
        settings: &WorkdaySettings,
    ) -> Result<(), DomainError> {
        let target_date =
            NaiveDate::parse_from_str(&self.workday_date, "%Y-%m-%d").map_err(|_| {
                DomainError::InvalidTimeFormat {
                    field: "workday_date".to_string(),
                    value: self.workday_date.clone(),
                }
            })?;
        let today = NaiveDate::parse_from_str(today_date, "%Y-%m-%d").map_err(|_| {
            DomainError::InvalidTimeFormat {
                field: "today_date".to_string(),
                value: today_date.to_string(),
            }
        })?;
        if target_date > today {
            return Err(DomainError::InvalidWorkdayDate(format!(
                "{} (cannot adjust a future workday date)",
                self.workday_date
            )));
        }

        let ordered: [(&str, Option<DateTime<Utc>>); 4] = [
            ("clock_in", clock_in),
            ("lunch_out", lunch_out),
            ("lunch_in", lunch_in),
            ("clock_out", clock_out),
        ];
        let mut prev: Option<(&str, DateTime<Utc>)> = None;
        for (name, ts_opt) in ordered {
            if let Some(ts) = ts_opt {
                if let Some((prev_name, prev_ts)) = prev {
                    if ts < prev_ts {
                        return Err(DomainError::InvalidTimeRange {
                            start: prev_name.to_string(),
                            end: name.to_string(),
                        });
                    }
                }
                prev = Some((name, ts));
            }
        }

        let sanitized_reason = reason.and_then(|r| {
            let trimmed = r.trim();
            if trimmed.is_empty() {
                None
            } else {
                Some(trimmed.chars().take(200).collect::<String>())
            }
        });

        self.clock_in_at = clock_in;
        self.lunch_out_at = lunch_out;
        self.lunch_in_at = lunch_in;
        self.clock_out_at = clock_out;
        self.adjustment_reason = sanitized_reason;

        self.status = if clock_out.is_some() {
            WorkdayStatus::Ended
        } else if lunch_out.is_some() && lunch_in.is_none() {
            WorkdayStatus::Lunch
        } else if clock_in.is_some() {
            WorkdayStatus::Working
        } else {
            WorkdayStatus::NotStarted
        };

        // Reset derived lunch/work fields so manual adjustment recalculates cleanly.
        self.lunch_actual_min = 0;
        self.lunch_delta_min = 0;
        if self.clock_in_at.is_none() {
            self.actual_work_min = 0;
        }

        self.recompute_live(now_utc, settings);
        Ok(())
    }

    pub fn apply_sleep_gap_resolution(
        &mut self,
        resolution: SleepGapResolution,
        gap_min: i64,
        settings: &WorkdaySettings,
    ) {
        let clamped_gap = gap_min.max(0);
        self.sleep_gap_min += clamped_gap;
        self.target_work_min = settings.target_work_min();

        match resolution {
            SleepGapResolution::LunchOrBreak => {
                self.lunch_actual_min += clamped_gap;
                self.lunch_delta_min = self.lunch_actual_min - settings.lunch_duration_min;
                self.recompute_expected_exit(settings);
            }
            SleepGapResolution::OfflineWork => {
                self.actual_work_min += clamped_gap;
                self.balance_min = self.actual_work_min - self.target_work_min;
            }
        }
    }

    pub fn authorize_overtime(
        &mut self,
        log_id: String,
        minutes: i64,
        reason: Option<String>,
        now_utc: DateTime<Utc>,
        max_overtime_min: i64,
    ) -> Result<OvertimeLog, DomainError> {
        if !(1..=720).contains(&minutes) {
            return Err(DomainError::InvalidOvertimeMinutes(minutes));
        }
        self.overtime_authorized_min += minutes;
        self.overtime_exceeds_cap = self.overtime_authorized_min > max_overtime_min;

        Ok(OvertimeLog {
            id: log_id,
            workday_date: self.workday_date.clone(),
            started_at: now_utc,
            ended_at: None,
            minutes_logged: minutes,
            reason,
        })
    }
}
