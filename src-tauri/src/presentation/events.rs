use tauri::{AppHandle, Emitter};

use crate::application::dto::{
    BlockCompletedEvent, ScheduleUpdatedEvent, SleepGapDetectedEvent, SyncStatusEvent,
    TimecardUpdatedEvent, TimerTickEvent,
};

pub const EVENT_TIMER_TICK: &str = "cadence://timer-tick";
pub const EVENT_SCHEDULE_UPDATED: &str = "cadence://schedule-updated";
pub const EVENT_TIMECARD_UPDATED: &str = "cadence://timecard-updated";
pub const EVENT_SYNC_STATUS: &str = "cadence://sync-status";
pub const EVENT_SLEEP_GAP_DETECTED: &str = "cadence://sleep-gap-detected";
pub const EVENT_BLOCK_COMPLETED: &str = "cadence://block-completed";

pub fn emit_timer_tick(app: &AppHandle, payload: &TimerTickEvent) {
    let _ = app.emit(EVENT_TIMER_TICK, payload);
}

pub fn emit_schedule_updated(app: &AppHandle, workday_date: &str) {
    let _ = app.emit(
        EVENT_SCHEDULE_UPDATED,
        &ScheduleUpdatedEvent {
            workday_date: workday_date.to_string(),
        },
    );
}

pub fn emit_timecard_updated(app: &AppHandle, payload: &TimecardUpdatedEvent) {
    let _ = app.emit(EVENT_TIMECARD_UPDATED, payload);
}

pub fn emit_sync_status(app: &AppHandle, payload: &SyncStatusEvent) {
    let _ = app.emit(EVENT_SYNC_STATUS, payload);
}

pub fn emit_sleep_gap_detected(app: &AppHandle, payload: &SleepGapDetectedEvent) {
    let _ = app.emit(EVENT_SLEEP_GAP_DETECTED, payload);
}

pub fn emit_block_completed(app: &AppHandle, payload: &BlockCompletedEvent) {
    let _ = app.emit(EVENT_BLOCK_COMPLETED, payload);
}
