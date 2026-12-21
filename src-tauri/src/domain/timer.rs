use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::domain::error::DomainError;
use crate::domain::scheduler::{BlockType, ScheduleBlock};

/// Sleep/wake gap detection threshold: wall-clock drift minus monotonic delta > 10 minutes.
pub const SLEEP_GAP_THRESHOLD_SECS: u64 = 600;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TimerRunState {
    Idle,
    Running,
    Paused,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TimerAction {
    Start,
    Pause,
    Resume,
    Complete,
    Skip,
    Snooze,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct TimerSnapshot {
    pub state: TimerRunState,
    pub active_block_id: Option<String>,
    pub active_block_title: Option<String>,
    pub active_block_type: Option<BlockType>,
    pub remaining_sec: u64,
    pub total_sec: u64,
    pub next_hint: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum TickOutcome {
    Unchanged,
    Ticked(TimerSnapshot),
    Completed {
        block_id: Option<String>,
        block_type: Option<BlockType>,
    },
    SleepGapDetected {
        gap_min: i64,
        slept_at_utc: DateTime<Utc>,
        woke_at_utc: DateTime<Utc>,
    },
}

#[derive(Debug, Clone)]
pub struct TimerEngine {
    state: TimerRunState,
    active_block_id: Option<String>,
    active_block_title: Option<String>,
    active_block_type: Option<BlockType>,
    remaining_sec: u64,
    total_sec: u64,
    next_hint: Option<String>,
    last_monotonic_secs: Option<u64>,
    last_wall_utc: Option<DateTime<Utc>>,
}

impl Default for TimerEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl TimerEngine {
    pub fn new() -> Self {
        Self {
            state: TimerRunState::Idle,
            active_block_id: None,
            active_block_title: None,
            active_block_type: None,
            remaining_sec: 0,
            total_sec: 0,
            next_hint: None,
            last_monotonic_secs: None,
            last_wall_utc: None,
        }
    }

    pub fn load_block(&mut self, block: &ScheduleBlock, next_hint: Option<String>) {
        let dur_sec = (block.end_at - block.start_at).num_seconds().max(60) as u64;
        self.state = TimerRunState::Idle;
        self.active_block_id = Some(block.id.clone());
        self.active_block_title = Some(block.title.clone());
        self.active_block_type = Some(block.block_type);
        self.remaining_sec = dur_sec;
        self.total_sec = dur_sec;
        self.next_hint = next_hint;
    }

    pub fn clear_block(&mut self) {
        self.state = TimerRunState::Idle;
        self.active_block_id = None;
        self.active_block_title = None;
        self.active_block_type = None;
        self.remaining_sec = 0;
        self.total_sec = 0;
        self.next_hint = None;
    }

    pub fn set_next_hint(&mut self, next_hint: Option<String>) {
        self.next_hint = next_hint;
    }

    pub fn update_active_block_title(&mut self, block_id: &str, title: String) -> bool {
        if self.active_block_id.as_deref() == Some(block_id) {
            self.active_block_title = Some(title);
            true
        } else {
            false
        }
    }

    pub fn active_block_id(&self) -> Option<&str> {
        self.active_block_id.as_deref()
    }

    pub fn active_block_type(&self) -> Option<BlockType> {
        self.active_block_type
    }

    pub fn state(&self) -> TimerRunState {
        self.state
    }

    pub fn snapshot(&self) -> TimerSnapshot {
        TimerSnapshot {
            state: self.state,
            active_block_id: self.active_block_id.clone(),
            active_block_title: self.active_block_title.clone(),
            active_block_type: self.active_block_type,
            remaining_sec: self.remaining_sec,
            total_sec: self.total_sec,
            next_hint: self.next_hint.clone(),
        }
    }

    pub fn seed_clock(&mut self, monotonic_secs: u64, now_utc: DateTime<Utc>) {
        self.last_monotonic_secs = Some(monotonic_secs);
        self.last_wall_utc = Some(now_utc);
    }

    pub fn apply_action(
        &mut self,
        action: TimerAction,
        snooze_min: Option<i64>,
        monotonic_secs: u64,
        now_utc: DateTime<Utc>,
    ) -> Result<TimerSnapshot, DomainError> {
        match action {
            TimerAction::Start | TimerAction::Resume => {
                if self.remaining_sec == 0 && self.total_sec > 0 {
                    self.remaining_sec = self.total_sec;
                }
                if self.active_block_id.is_some() || self.remaining_sec > 0 {
                    self.state = TimerRunState::Running;
                }
                self.last_monotonic_secs = Some(monotonic_secs);
                self.last_wall_utc = Some(now_utc);
            }
            TimerAction::Pause => {
                if self.state == TimerRunState::Running {
                    self.state = TimerRunState::Paused;
                }
                self.last_monotonic_secs = Some(monotonic_secs);
                self.last_wall_utc = Some(now_utc);
            }
            TimerAction::Snooze => {
                let mins = snooze_min.unwrap_or(5);
                if !(1..=120).contains(&mins) {
                    return Err(DomainError::InvalidSnoozeMinutes(mins));
                }
                self.remaining_sec = self.remaining_sec.saturating_add((mins as u64) * 60);
                self.total_sec = self.total_sec.max(self.remaining_sec);
                self.last_monotonic_secs = Some(monotonic_secs);
                self.last_wall_utc = Some(now_utc);
            }
            TimerAction::Complete | TimerAction::Skip => {
                self.state = TimerRunState::Idle;
                self.last_monotonic_secs = Some(monotonic_secs);
                self.last_wall_utc = Some(now_utc);
            }
        }
        Ok(self.snapshot())
    }

    pub fn tick(&mut self, monotonic_secs: u64, now_utc: DateTime<Utc>) -> TickOutcome {
        let (Some(prev_mono), Some(prev_wall)) = (self.last_monotonic_secs, self.last_wall_utc)
        else {
            self.last_monotonic_secs = Some(monotonic_secs);
            self.last_wall_utc = Some(now_utc);
            return TickOutcome::Unchanged;
        };

        let mono_delta = monotonic_secs.saturating_sub(prev_mono);
        let wall_delta = (now_utc - prev_wall).num_seconds().max(0) as u64;

        self.last_monotonic_secs = Some(monotonic_secs);
        self.last_wall_utc = Some(now_utc);

        // Detect OS sleep/hibernate gap when wall clock jumped > 10m ahead of monotonic clock.
        if wall_delta > mono_delta && (wall_delta - mono_delta) > SLEEP_GAP_THRESHOLD_SECS {
            if self.state == TimerRunState::Running {
                self.state = TimerRunState::Paused;
            }
            let gap_min = ((wall_delta - mono_delta) / 60) as i64;
            return TickOutcome::SleepGapDetected {
                gap_min,
                slept_at_utc: prev_wall,
                woke_at_utc: now_utc,
            };
        }

        if self.state != TimerRunState::Running {
            return TickOutcome::Unchanged;
        }

        if mono_delta == 0 {
            return TickOutcome::Unchanged;
        }

        self.remaining_sec = self.remaining_sec.saturating_sub(mono_delta);
        if self.remaining_sec == 0 {
            self.state = TimerRunState::Idle;
            return TickOutcome::Completed {
                block_id: self.active_block_id.clone(),
                block_type: self.active_block_type,
            };
        }

        TickOutcome::Ticked(self.snapshot())
    }
}
