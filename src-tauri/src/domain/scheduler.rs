use chrono::{DateTime, Duration, NaiveDate, NaiveTime, TimeZone, Utc};
use serde::{Deserialize, Serialize};
use std::str::FromStr;

use crate::domain::error::DomainError;
use crate::domain::settings::{parse_hh_mm, WorkdaySettings};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum CalendarSlotStatus {
    Busy,
    Tentative,
    Free,
}

impl CalendarSlotStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Busy => "busy",
            Self::Tentative => "tentative",
            Self::Free => "free",
        }
    }
}

impl FromStr for CalendarSlotStatus {
    type Err = DomainError;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "busy" => Ok(Self::Busy),
            "tentative" => Ok(Self::Tentative),
            "free" => Ok(Self::Free),
            _ => Ok(Self::Busy),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum RsvpStatus {
    Accepted,
    Declined,
    Tentative,
    None,
}

impl RsvpStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Accepted => "accepted",
            Self::Declined => "declined",
            Self::Tentative => "tentative",
            Self::None => "none",
        }
    }
}

impl FromStr for RsvpStatus {
    type Err = DomainError;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "accepted" => Ok(Self::Accepted),
            "declined" => Ok(Self::Declined),
            "tentative" => Ok(Self::Tentative),
            _ => Ok(Self::None),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct CalendarSlot {
    pub id: String,
    pub account_id: String,
    pub external_id: String,
    pub title: String,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
    pub status: CalendarSlotStatus,
    pub rsvp_status: RsvpStatus,
    pub hidden_locally: bool,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum BlockType {
    Pomodoro,
    ShortBreak,
    LongBreak,
    Water,
    Lunch,
    Coffee,
    Snack,
    Stretch,
    Triage,
    Meeting,
}

impl BlockType {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Pomodoro => "pomodoro",
            Self::ShortBreak => "short_break",
            Self::LongBreak => "long_break",
            Self::Water => "water",
            Self::Lunch => "lunch",
            Self::Coffee => "coffee",
            Self::Snack => "snack",
            Self::Stretch => "stretch",
            Self::Triage => "triage",
            Self::Meeting => "meeting",
        }
    }
}

impl FromStr for BlockType {
    type Err = DomainError;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "pomodoro" => Ok(Self::Pomodoro),
            "short_break" => Ok(Self::ShortBreak),
            "long_break" => Ok(Self::LongBreak),
            "water" => Ok(Self::Water),
            "lunch" => Ok(Self::Lunch),
            "coffee" => Ok(Self::Coffee),
            "snack" => Ok(Self::Snack),
            "stretch" => Ok(Self::Stretch),
            "triage" => Ok(Self::Triage),
            "meeting" => Ok(Self::Meeting),
            _ => Ok(Self::Pomodoro),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum BlockStatus {
    Planned,
    Active,
    Completed,
    Skipped,
    Snoozed,
}

impl BlockStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Planned => "planned",
            Self::Active => "active",
            Self::Completed => "completed",
            Self::Skipped => "skipped",
            Self::Snoozed => "snoozed",
        }
    }
}

impl FromStr for BlockStatus {
    type Err = DomainError;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "planned" => Ok(Self::Planned),
            "active" => Ok(Self::Active),
            "completed" => Ok(Self::Completed),
            "skipped" => Ok(Self::Skipped),
            "snoozed" => Ok(Self::Snoozed),
            _ => Ok(Self::Planned),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum BlockSource {
    Deterministic,
    LocalAi,
    Manual,
}

impl BlockSource {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Deterministic => "deterministic",
            Self::LocalAi => "local_ai",
            Self::Manual => "manual",
        }
    }
}

impl FromStr for BlockSource {
    type Err = DomainError;
    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "deterministic" => Ok(Self::Deterministic),
            "local_ai" => Ok(Self::LocalAi),
            "manual" => Ok(Self::Manual),
            _ => Ok(Self::Deterministic),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScheduleBlock {
    pub id: String,
    pub workday_date: String,
    pub title: String,
    pub block_type: BlockType,
    pub task_id: Option<String>,
    pub calendar_slot_id: Option<String>,
    pub start_at: DateTime<Utc>,
    pub end_at: DateTime<Utc>,
    pub status: BlockStatus,
    pub source: BlockSource,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct BoundaryHint {
    pub at_utc: DateTime<Utc>,
    pub message: String,
    pub contiguous_meeting_min: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct ScheduleResult {
    pub blocks: Vec<ScheduleBlock>,
    pub boundary_hints: Vec<BoundaryHint>,
}

fn overlaps(a_start: i64, a_end: i64, b_start: i64, b_end: i64) -> bool {
    a_start < b_end && b_start < a_end
}

fn utc_at_minute(date: NaiveDate, minute_from_midnight: i64) -> DateTime<Utc> {
    let midnight = Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN));
    midnight + Duration::minutes(minute_from_midnight)
}

fn minute_offset(date: NaiveDate, dt: DateTime<Utc>) -> i64 {
    let midnight = Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN));
    (dt - midnight).num_minutes()
}

fn find_free_anchor(
    pref_start: i64,
    duration: i64,
    tolerance: i64,
    day_start: i64,
    day_end: i64,
    occupied: &[(i64, i64)],
) -> Option<i64> {
    let mut candidates = Vec::new();
    let mut delta = 0;
    while delta <= tolerance {
        if delta == 0 {
            candidates.push(pref_start);
        } else {
            candidates.push(pref_start + delta);
            candidates.push(pref_start - delta);
        }
        delta += 5;
    }

    for start in candidates {
        let end = start + duration;
        if start < day_start || end > day_end {
            continue;
        }
        if !occupied
            .iter()
            .any(|&(os, oe)| overlaps(start, end, os, oe))
        {
            return Some(start);
        }
    }
    None
}

fn compute_boundary_hints(date: NaiveDate, busy_intervals: &[(i64, i64)]) -> Vec<BoundaryHint> {
    if busy_intervals.is_empty() {
        return Vec::new();
    }
    let mut sorted = busy_intervals.to_vec();
    sorted.sort_by_key(|&(s, e)| (s, e));

    let mut merged: Vec<(i64, i64)> = Vec::new();
    for (s, e) in sorted {
        if let Some(last) = merged.last_mut() {
            // Treat meetings separated by <= 5 minutes as back-to-back.
            if s <= last.1 + 5 {
                last.1 = last.1.max(e);
                continue;
            }
        }
        merged.push((s, e));
    }

    merged
        .into_iter()
        .filter_map(|(s, e)| {
            let span = e - s;
            if span > 60 {
                Some(BoundaryHint {
                    at_utc: utc_at_minute(date, e),
                    message: "Back-to-back meetings over 60m: drink water at boundary".to_string(),
                    contiguous_meeting_min: span,
                })
            } else {
                None
            }
        })
        .collect()
}

/// Deterministic Auto-Scheduler obeying the 4-tier priority hierarchy:
/// 1. Non-hidden `busy` CalendarSlots (and manual blocks) are immovable.
/// 2. Physiological anchors (lunch, coffee, snack) shift within ±tolerance_min.
/// 3. Remaining free gaps >= pomodoro_min fill with Pomodoro + Break cycles;
///    gaps of 10..(pomodoro_min - 1) become Quick Admin / Triage slots.
/// 4. Micro-wellness bundling (odd breaks: Water, even breaks: Water + Stretch)
///    and boundary water hints for back-to-back meetings > 60m.
pub fn build_deterministic_schedule(
    workday_date: &str,
    settings: &WorkdaySettings,
    calendar_slots: &[CalendarSlot],
    manual_blocks: &[ScheduleBlock],
) -> Result<ScheduleResult, DomainError> {
    let date = NaiveDate::parse_from_str(workday_date, "%Y-%m-%d")
        .map_err(|_| DomainError::InvalidWorkdayDate(workday_date.to_string()))?;
    let day_start = parse_hh_mm("start_time", &settings.start_time)?;
    let day_end = parse_hh_mm("end_time", &settings.end_time)?;
    if day_end <= day_start {
        return Err(DomainError::InvalidTimeRange {
            start: settings.start_time.clone(),
            end: settings.end_time.clone(),
        });
    }

    let mut occupied: Vec<(i64, i64)> = Vec::new();
    let mut busy_intervals: Vec<(i64, i64)> = Vec::new();
    let mut blocks: Vec<ScheduleBlock> = Vec::new();

    // Priority 1: Non-hidden busy meetings are immovable.
    for slot in calendar_slots {
        if slot.hidden_locally || slot.status != CalendarSlotStatus::Busy {
            continue;
        }
        let s_min = minute_offset(date, slot.start_at);
        let e_min = minute_offset(date, slot.end_at);
        if e_min <= s_min {
            continue;
        }
        // Only schedule slots overlapping the workday window.
        if !overlaps(s_min, e_min, day_start, day_end) {
            continue;
        }
        occupied.push((s_min, e_min));
        busy_intervals.push((s_min, e_min));
        blocks.push(ScheduleBlock {
            id: format!("mtg-{workday_date}-{}", slot.id),
            workday_date: workday_date.to_string(),
            title: slot.title.clone(),
            block_type: BlockType::Meeting,
            task_id: None,
            calendar_slot_id: Some(slot.id.clone()),
            start_at: slot.start_at,
            end_at: slot.end_at,
            status: BlockStatus::Planned,
            source: BlockSource::Deterministic,
        });
    }

    // Reserve manual blocks (never overwritten by deterministic scheduler).
    for mb in manual_blocks {
        let s_min = minute_offset(date, mb.start_at);
        let e_min = minute_offset(date, mb.end_at);
        if e_min > s_min && overlaps(s_min, e_min, day_start, day_end) {
            occupied.push((s_min, e_min));
        }
        blocks.push(mb.clone());
    }

    let boundary_hints = compute_boundary_hints(date, &busy_intervals);

    // Priority 2: Physiological anchors with tolerance shift.
    let mut place_anchor =
        |id: &str, title: &str, block_type: BlockType, pref_hhmm: &str, dur: i64, tol: i64| {
            if dur <= 0 {
                return;
            }
            let anchor_id = format!("{id}-{workday_date}");
            if blocks.iter().any(|b| b.id == anchor_id) {
                return;
            }
            let Ok(pref) = parse_hh_mm("anchor", pref_hhmm) else {
                return;
            };
            if let Some(start) = find_free_anchor(pref, dur, tol, day_start, day_end, &occupied) {
                let end = start + dur;
                occupied.push((start, end));
                blocks.push(ScheduleBlock {
                    id: anchor_id,
                    workday_date: workday_date.to_string(),
                    title: title.to_string(),
                    block_type,
                    task_id: None,
                    calendar_slot_id: None,
                    start_at: utc_at_minute(date, start),
                    end_at: utc_at_minute(date, end),
                    status: BlockStatus::Planned,
                    source: BlockSource::Deterministic,
                });
            }
        };

    place_anchor(
        "anchor-lunch",
        "Lunch Anchor",
        BlockType::Lunch,
        &settings.lunch_time,
        settings.lunch_duration_min,
        settings.lunch_tolerance_min,
    );
    if settings.coffee_enabled {
        place_anchor(
            "anchor-coffee",
            "Morning Coffee",
            BlockType::Coffee,
            &settings.coffee_time,
            15,
            30,
        );
    }
    if settings.snack_enabled {
        place_anchor(
            "anchor-snack",
            "Afternoon Snack",
            BlockType::Snack,
            &settings.snack_time,
            15,
            30,
        );
    }

    // Compute remaining free gaps within [day_start, day_end].
    occupied.sort_by_key(|&(s, e)| (s, e));
    let mut cursor = day_start;
    let mut gaps: Vec<(i64, i64)> = Vec::new();
    for (occ_start, occ_end) in occupied {
        let clamped_start = occ_start.max(day_start);
        let clamped_end = occ_end.min(day_end);
        if clamped_start > cursor {
            gaps.push((cursor, clamped_start));
        }
        cursor = cursor.max(clamped_end);
    }
    if cursor < day_end {
        gaps.push((cursor, day_end));
    }

    // Priority 3 & 4: Pomodoro cycles, bundled micro-wellness breaks, and triage slots.
    let mut pomo_idx = 1usize;
    let mut cycle = 0usize;
    let pomo_min = settings.pomodoro_min.max(1);
    let short_min = settings.short_break_min.max(1);
    let long_min = settings.long_break_min.max(1);
    let cycles_before_long = settings.cycles_before_long.max(1) as usize;

    for (gap_start, gap_end) in gaps {
        let mut t = gap_start;
        while gap_end - t >= pomo_min {
            let p_end = t + pomo_min;
            blocks.push(ScheduleBlock {
                id: format!("pomo-{workday_date}-{pomo_idx}"),
                workday_date: workday_date.to_string(),
                title: format!("Pomodoro #{pomo_idx}"),
                block_type: BlockType::Pomodoro,
                task_id: None,
                calendar_slot_id: None,
                start_at: utc_at_minute(date, t),
                end_at: utc_at_minute(date, p_end),
                status: BlockStatus::Planned,
                source: BlockSource::Deterministic,
            });
            pomo_idx += 1;
            cycle += 1;
            t = p_end;

            let is_long = cycle % cycles_before_long == 0;
            let b_dur = if is_long { long_min } else { short_min };
            if gap_end - t >= b_dur {
                let title = if settings.bundle_micro_breaks {
                    if cycle % 2 == 0 {
                        "Break · Water + Stretch"
                    } else {
                        "Break · Water"
                    }
                } else if is_long {
                    "Long Break"
                } else {
                    "Short Break"
                };
                blocks.push(ScheduleBlock {
                    id: format!("brk-{workday_date}-{cycle}"),
                    workday_date: workday_date.to_string(),
                    title: title.to_string(),
                    block_type: if is_long {
                        BlockType::LongBreak
                    } else {
                        BlockType::ShortBreak
                    },
                    task_id: None,
                    calendar_slot_id: None,
                    start_at: utc_at_minute(date, t),
                    end_at: utc_at_minute(date, t + b_dur),
                    status: BlockStatus::Planned,
                    source: BlockSource::Deterministic,
                });
                t += b_dur;
            }
        }

        let remaining = gap_end - t;
        if remaining >= 10 {
            blocks.push(ScheduleBlock {
                id: format!("triage-{workday_date}-{t}"),
                workday_date: workday_date.to_string(),
                title: "Quick Admin / Triage".to_string(),
                block_type: BlockType::Triage,
                task_id: None,
                calendar_slot_id: None,
                start_at: utc_at_minute(date, t),
                end_at: utc_at_minute(date, gap_end),
                status: BlockStatus::Planned,
                source: BlockSource::Deterministic,
            });
        }
    }

    blocks.sort_by_key(|b| (b.start_at, b.id.clone()));

    Ok(ScheduleResult {
        blocks,
        boundary_hints,
    })
}
