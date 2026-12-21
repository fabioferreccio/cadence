use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::domain::error::DomainError;
use crate::domain::holidays::{validate_iso_date, validate_year_month, Holiday};
use crate::domain::scheduler::{BlockStatus, BlockType, ScheduleBlock};
use crate::domain::settings::WorkdaySettings;
use crate::domain::timecard::WorkdaySession;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ActivityCategory {
    Focus,
    Meeting,
    Triage,
    Wellness,
}

impl ActivityCategory {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Focus => "focus",
            Self::Meeting => "meeting",
            Self::Triage => "triage",
            Self::Wellness => "wellness",
        }
    }

    pub fn from_block_type(block_type: BlockType) -> Self {
        match block_type {
            BlockType::Pomodoro => Self::Focus,
            BlockType::Meeting => Self::Meeting,
            BlockType::Triage => Self::Triage,
            BlockType::ShortBreak
            | BlockType::LongBreak
            | BlockType::Water
            | BlockType::Lunch
            | BlockType::Coffee
            | BlockType::Snack
            | BlockType::Stretch => Self::Wellness,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TimeSplit {
    pub focus_min: i64,
    pub meeting_min: i64,
    pub triage_min: i64,
    pub wellness_min: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DailyActivityRow {
    pub time: String,
    pub title: String,
    pub category: ActivityCategory,
    pub status: BlockStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DailyReport {
    pub workday_date: String,
    pub has_data: bool,
    pub clock_range: String,
    pub worked_min: i64,
    pub target_work_min: i64,
    pub balance_min: i64,
    pub lunch_actual_min: i64,
    pub lunch_delta_min: i64,
    pub lunch_allowance_min: i64,
    pub pomodoros_done: i64,
    pub wellness_pct: i64,
    pub is_holiday: bool,
    pub holiday_name: Option<String>,
    pub split: TimeSplit,
    pub activities: Vec<DailyActivityRow>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct MonthlyReportRow {
    pub workday_date: String,
    pub clock_range: String,
    pub lunch_actual_min: i64,
    pub lunch_delta_min: i64,
    pub worked_min: i64,
    pub target_work_min: i64,
    pub balance_min: i64,
    pub pomodoros_done: i64,
    pub wellness_pct: i64,
    pub is_holiday: bool,
    pub holiday_name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct MonthlyReport {
    pub year_month: String,
    pub workdays_tracked: i64,
    pub holidays_count: i64,
    pub total_worked_min: i64,
    pub total_target_min: i64,
    pub hour_bank_min: i64,
    pub total_pomodoros: i64,
    pub avg_wellness_pct: i64,
    pub rows: Vec<MonthlyReportRow>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ReportExportPayload {
    pub filename: String,
    pub mime_type: String,
    pub content: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct WellnessSnapshot {
    pub workday_date: String,
    pub water_cups: i64,
    pub water_goal: i64,
    pub stretch_count: i64,
    pub stretch_goal: i64,
    pub pomodoros_done: i64,
}

pub fn compute_wellness_pct(w: &WellnessSnapshot) -> i64 {
    let mut parts = Vec::new();
    if w.water_goal > 0 {
        let pct = ((w.water_cups.max(0) * 100) / w.water_goal).min(100);
        parts.push(pct);
    }
    if w.stretch_goal > 0 {
        let pct = ((w.stretch_count.max(0) * 100) / w.stretch_goal).min(100);
        parts.push(pct);
    }
    if parts.is_empty() {
        return 0;
    }
    let sum: i64 = parts.iter().sum();
    (sum / parts.len() as i64).clamp(0, 100)
}

fn format_clock_range(session: Option<&WorkdaySession>) -> String {
    let Some(s) = session else {
        return "—".to_string();
    };
    let in_str = s
        .clock_in_at
        .map(|dt| dt.format("%H:%M").to_string())
        .unwrap_or_else(|| "—".to_string());
    let out_str = s
        .clock_out_at
        .map(|dt| dt.format("%H:%M").to_string())
        .unwrap_or_else(|| "—".to_string());
    if s.clock_in_at.is_none() && s.clock_out_at.is_none() {
        "—".to_string()
    } else {
        format!("{in_str}–{out_str}")
    }
}

fn pick_holiday_for_date<'a>(holidays: &'a [Holiday], date: &str) -> Option<&'a Holiday> {
    holidays
        .iter()
        .filter(|h| h.date == date)
        .min_by_key(|h| h.scope.precedence_rank())
}

pub fn build_daily_report(
    workday_date: &str,
    settings: &WorkdaySettings,
    session: Option<&WorkdaySession>,
    wellness: Option<&WellnessSnapshot>,
    blocks: &[ScheduleBlock],
    holidays: &[Holiday],
) -> Result<DailyReport, DomainError> {
    validate_iso_date(workday_date)?;

    let holiday = pick_holiday_for_date(holidays, workday_date);
    let is_holiday = holiday.is_some();
    let holiday_name = holiday.map(|h| h.name.clone());

    let mut split = TimeSplit {
        focus_min: 0,
        meeting_min: 0,
        triage_min: 0,
        wellness_min: 0,
    };
    let mut activities = Vec::with_capacity(blocks.len());
    for b in blocks {
        let dur = (b.end_at - b.start_at).num_minutes().max(0);
        let category = ActivityCategory::from_block_type(b.block_type);
        match category {
            ActivityCategory::Focus => split.focus_min += dur,
            ActivityCategory::Meeting => split.meeting_min += dur,
            ActivityCategory::Triage => split.triage_min += dur,
            ActivityCategory::Wellness => split.wellness_min += dur,
        }
        activities.push(DailyActivityRow {
            time: b.start_at.format("%H:%M").to_string(),
            title: b.title.clone(),
            category,
            status: b.status,
        });
    }

    let worked_min = session.map(|s| s.actual_work_min).unwrap_or(0);
    let target_work_min = if is_holiday {
        0
    } else {
        session
            .map(|s| s.target_work_min)
            .unwrap_or_else(|| settings.target_work_min())
    };
    let balance_min = worked_min - target_work_min;
    let lunch_actual_min = session.map(|s| s.lunch_actual_min).unwrap_or(0);
    let lunch_delta_min = session.map(|s| s.lunch_delta_min).unwrap_or(0);
    let pomodoros_done = wellness.map(|w| w.pomodoros_done).unwrap_or(0);
    let wellness_pct = wellness.map(compute_wellness_pct).unwrap_or(0);

    let has_data = session
        .map(|s| s.clock_in_at.is_some() || s.actual_work_min > 0)
        .unwrap_or(false)
        || wellness
            .map(|w| w.water_cups > 0 || w.stretch_count > 0 || w.pomodoros_done > 0)
            .unwrap_or(false)
        || !blocks.is_empty();

    Ok(DailyReport {
        workday_date: workday_date.to_string(),
        has_data,
        clock_range: if is_holiday && worked_min == 0 {
            format!("Holiday ({})", holiday_name.as_deref().unwrap_or(""))
        } else {
            format_clock_range(session)
        },
        worked_min,
        target_work_min,
        balance_min,
        lunch_actual_min,
        lunch_delta_min,
        lunch_allowance_min: settings.lunch_duration_min,
        pomodoros_done,
        wellness_pct,
        is_holiday,
        holiday_name,
        split,
        activities,
    })
}

pub fn build_monthly_report(
    year_month: &str,
    sessions: &[WorkdaySession],
    wellness_logs: &[WellnessSnapshot],
    holidays: &[Holiday],
) -> Result<MonthlyReport, DomainError> {
    validate_year_month(year_month)?;

    let mut session_map: BTreeMap<&str, &WorkdaySession> = BTreeMap::new();
    let mut all_dates: BTreeMap<String, ()> = BTreeMap::new();
    for s in sessions {
        if s.workday_date.starts_with(year_month) {
            session_map.insert(&s.workday_date, s);
            all_dates.insert(s.workday_date.clone(), ());
        }
    }

    let mut wellness_map: BTreeMap<&str, &WellnessSnapshot> = BTreeMap::new();
    for w in wellness_logs {
        if w.workday_date.starts_with(year_month) {
            wellness_map.insert(&w.workday_date, w);
            all_dates.insert(w.workday_date.clone(), ());
        }
    }

    let mut holiday_map: BTreeMap<&str, &Holiday> = BTreeMap::new();
    for h in holidays {
        if h.date.starts_with(year_month) {
            holiday_map
                .entry(&h.date)
                .and_modify(|existing| {
                    if h.scope.precedence_rank() < existing.scope.precedence_rank() {
                        *existing = h;
                    }
                })
                .or_insert(h);
            all_dates.insert(h.date.clone(), ());
        }
    }

    let mut rows = Vec::with_capacity(all_dates.len());
    let mut workdays_tracked = 0i64;
    let mut holidays_count = 0i64;
    let mut total_worked_min = 0i64;
    let mut total_target_min = 0i64;
    let mut total_pomodoros = 0i64;
    let mut wellness_sum = 0i64;
    let mut wellness_days = 0i64;

    for date in all_dates.keys() {
        let session = session_map.get(date.as_str()).copied();
        let wellness = wellness_map.get(date.as_str()).copied();
        let holiday = holiday_map.get(date.as_str()).copied();
        let is_holiday = holiday.is_some();
        let holiday_name = holiday.map(|h| h.name.clone());

        if is_holiday {
            holidays_count += 1;
        }

        let worked_min = session.map(|s| s.actual_work_min).unwrap_or(0);
        let target_work_min = if is_holiday {
            0
        } else {
            session.map(|s| s.target_work_min).unwrap_or(0)
        };
        let balance_min = worked_min - target_work_min;
        let lunch_actual_min = session.map(|s| s.lunch_actual_min).unwrap_or(0);
        let lunch_delta_min = session.map(|s| s.lunch_delta_min).unwrap_or(0);
        let pomodoros_done = wellness.map(|w| w.pomodoros_done).unwrap_or(0);
        let wellness_pct = wellness.map(compute_wellness_pct).unwrap_or(0);

        if !is_holiday {
            if session
                .map(|s| s.clock_in_at.is_some() || s.actual_work_min > 0)
                .unwrap_or(false)
            {
                workdays_tracked += 1;
            }
            if let Some(_w) = wellness {
                wellness_sum += wellness_pct;
                wellness_days += 1;
            }
        }

        total_worked_min += worked_min;
        total_target_min += target_work_min;
        total_pomodoros += pomodoros_done;

        let clock_range = if is_holiday && worked_min == 0 {
            format!("Holiday ({})", holiday_name.as_deref().unwrap_or(""))
        } else {
            format_clock_range(session)
        };

        rows.push(MonthlyReportRow {
            workday_date: date.clone(),
            clock_range,
            lunch_actual_min,
            lunch_delta_min,
            worked_min,
            target_work_min,
            balance_min,
            pomodoros_done,
            wellness_pct,
            is_holiday,
            holiday_name,
        });
    }

    let avg_wellness_pct = if wellness_days > 0 {
        wellness_sum / wellness_days
    } else {
        0
    };

    Ok(MonthlyReport {
        year_month: year_month.to_string(),
        workdays_tracked,
        holidays_count,
        total_worked_min,
        total_target_min,
        hour_bank_min: total_worked_min - total_target_min,
        total_pomodoros,
        avg_wellness_pct,
        rows,
    })
}

/// RFC 4180 CSV cell escaping with formula-injection neutralization (`=`, `+`, `-`, `@`, `\t`, `\r`).
pub fn neutralize_csv_cell(value: &str) -> String {
    let needs_prefix = value
        .chars()
        .next()
        .map(|c| matches!(c, '=' | '+' | '-' | '@' | '\t' | '\r'))
        .unwrap_or(false);
    let neutralized = if needs_prefix {
        format!("'{value}")
    } else {
        value.to_string()
    };
    let escaped = neutralized.replace('"', "\"\"");
    format!("\"{escaped}\"")
}

pub fn export_daily_csv(report: &DailyReport) -> ReportExportPayload {
    let mut lines = Vec::with_capacity(report.activities.len() + 1);
    lines.push("Date,Time,Activity,Category,Status".to_string());
    for a in &report.activities {
        lines.push(format!(
            "{},{},{},{},{}",
            report.workday_date,
            a.time,
            neutralize_csv_cell(&a.title),
            a.category.as_str(),
            a.status.as_str()
        ));
    }
    ReportExportPayload {
        filename: format!("cadence-report-{}.csv", report.workday_date),
        mime_type: "text/csv;charset=utf-8".to_string(),
        content: lines.join("\n"),
    }
}

pub fn export_daily_markdown(report: &DailyReport) -> ReportExportPayload {
    let mut lines = vec![
        format!("# Daily Report — {}", report.workday_date),
        format!(
            "- **Worked / Target**: {}m / {}m",
            report.worked_min, report.target_work_min
        ),
        format!("- **Balance**: {}m", report.balance_min),
        format!(
            "- **Lunch**: {}m (allowance {}m, delta {}m)",
            report.lunch_actual_min, report.lunch_allowance_min, report.lunch_delta_min
        ),
        format!(
            "- **Wellness**: {}% | **Pomodoros**: {}",
            report.wellness_pct, report.pomodoros_done
        ),
    ];
    if report.is_holiday {
        lines.push(format!(
            "- **Holiday**: {}",
            report.holiday_name.as_deref().unwrap_or("Holiday")
        ));
    }
    lines.push(String::new());
    lines.push("| Time | Activity | Category | Status |".to_string());
    lines.push("| --- | --- | --- | --- |".to_string());
    for a in &report.activities {
        let title = a.title.replace('|', "\\|");
        lines.push(format!(
            "| {} | {} | {} | {} |",
            a.time,
            title,
            a.category.as_str(),
            a.status.as_str()
        ));
    }
    ReportExportPayload {
        filename: format!("cadence-report-{}.md", report.workday_date),
        mime_type: "text/markdown;charset=utf-8".to_string(),
        content: lines.join("\n"),
    }
}

pub fn export_monthly_csv(report: &MonthlyReport) -> ReportExportPayload {
    let mut lines = Vec::with_capacity(report.rows.len() + 1);
    lines.push(
        "Date,ClockRange,LunchMin,WorkedMin,TargetMin,BalanceMin,Pomodoros,WellnessPct,Holiday"
            .to_string(),
    );
    for r in &report.rows {
        lines.push(format!(
            "{},{},{},{},{},{},{},{},{}",
            r.workday_date,
            neutralize_csv_cell(&r.clock_range),
            r.lunch_actual_min,
            r.worked_min,
            r.target_work_min,
            r.balance_min,
            r.pomodoros_done,
            r.wellness_pct,
            neutralize_csv_cell(r.holiday_name.as_deref().unwrap_or(""))
        ));
    }
    ReportExportPayload {
        filename: format!("cadence-report-{}.csv", report.year_month),
        mime_type: "text/csv;charset=utf-8".to_string(),
        content: lines.join("\n"),
    }
}

pub fn export_monthly_markdown(report: &MonthlyReport) -> ReportExportPayload {
    let mut lines = vec![
        format!("# Monthly Report — {}", report.year_month),
        format!(
            "- **Total Worked**: {}m / {}m",
            report.total_worked_min, report.total_target_min
        ),
        format!("- **Hour Bank**: {}m", report.hour_bank_min),
        format!(
            "- **Avg Wellness**: {}% | **Pomodoros**: {}",
            report.avg_wellness_pct, report.total_pomodoros
        ),
        String::new(),
        "| Date | Clock Range | Lunch | Worked | Balance | Pomos | Wellness |".to_string(),
        "| --- | --- | --- | --- | --- | --- | --- |".to_string(),
    ];
    for r in &report.rows {
        if r.is_holiday {
            let name = r.holiday_name.as_deref().unwrap_or("").replace('|', "\\|");
            lines.push(format!(
                "| {} | Holiday ({}) | — | 0m | 0m | 0 | — |",
                r.workday_date, name
            ));
        } else {
            lines.push(format!(
                "| {} | {} | {}m | {}m | {}m | {} | {}% |",
                r.workday_date,
                r.clock_range,
                r.lunch_actual_min,
                r.worked_min,
                r.balance_min,
                r.pomodoros_done,
                r.wellness_pct
            ));
        }
    }
    ReportExportPayload {
        filename: format!("cadence-report-{}.md", report.year_month),
        mime_type: "text/markdown;charset=utf-8".to_string(),
        content: lines.join("\n"),
    }
}
