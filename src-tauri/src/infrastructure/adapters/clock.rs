use std::sync::{Arc, Mutex};
use std::time::Instant;

use chrono::{DateTime, Duration, Local, Utc};

use crate::application::ports::ClockPort;

/// Production monotonic + UTC/local wall clock backed by `std::time::Instant`, `chrono::Utc`, and `chrono::Local`.
pub struct SystemClock {
    origin: Instant,
}

impl SystemClock {
    pub fn new() -> Self {
        Self {
            origin: Instant::now(),
        }
    }
}

impl Default for SystemClock {
    fn default() -> Self {
        Self::new()
    }
}

impl ClockPort for SystemClock {
    fn now_utc(&self) -> DateTime<Utc> {
        Utc::now()
    }

    fn local_wall_now(&self) -> DateTime<Utc> {
        Local::now().naive_local().and_utc()
    }

    fn monotonic_secs(&self) -> u64 {
        self.origin.elapsed().as_secs()
    }
}

#[derive(Debug, Clone)]
struct FakeClockState {
    now_utc: DateTime<Utc>,
    monotonic_secs: u64,
    local_offset_min: i64,
}

/// Deterministic fake clock for tests (supports independent wall and monotonic advancement
/// to simulate OS sleep/wake gaps with zero real wall-clock sleeps).
#[derive(Debug, Clone)]
pub struct FakeClock {
    state: Arc<Mutex<FakeClockState>>,
}

impl FakeClock {
    pub fn new(initial_utc: DateTime<Utc>) -> Self {
        Self {
            state: Arc::new(Mutex::new(FakeClockState {
                now_utc: initial_utc,
                monotonic_secs: 0,
                local_offset_min: 0,
            })),
        }
    }

    pub fn with_local_offset_min(self, offset_min: i64) -> Self {
        if let Ok(mut s) = self.state.lock() {
            s.local_offset_min = offset_min;
        }
        self
    }

    pub fn advance(&self, seconds: i64) {
        if let Ok(mut s) = self.state.lock() {
            s.now_utc += Duration::seconds(seconds);
            if seconds > 0 {
                s.monotonic_secs = s.monotonic_secs.saturating_add(seconds as u64);
            }
        }
    }

    pub fn advance_wall_only(&self, seconds: i64) {
        if let Ok(mut s) = self.state.lock() {
            s.now_utc += Duration::seconds(seconds);
        }
    }

    pub fn set_now_utc(&self, now_utc: DateTime<Utc>) {
        if let Ok(mut s) = self.state.lock() {
            s.now_utc = now_utc;
        }
    }

    pub fn set_monotonic_secs(&self, monotonic_secs: u64) {
        if let Ok(mut s) = self.state.lock() {
            s.monotonic_secs = monotonic_secs;
        }
    }
}

impl ClockPort for FakeClock {
    fn now_utc(&self) -> DateTime<Utc> {
        self.state
            .lock()
            .map(|s| s.now_utc)
            .unwrap_or_else(|_| Utc::now())
    }

    fn local_wall_now(&self) -> DateTime<Utc> {
        self.state
            .lock()
            .map(|s| s.now_utc + Duration::minutes(s.local_offset_min))
            .unwrap_or_else(|_| Utc::now())
    }

    fn monotonic_secs(&self) -> u64 {
        self.state.lock().map(|s| s.monotonic_secs).unwrap_or(0)
    }
}
