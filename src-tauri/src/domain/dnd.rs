use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::domain::scheduler::{CalendarSlot, CalendarSlotStatus};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum AlertTier {
    Tier1Ambient,
    Tier2Toast,
    Tier3Overlay,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DndState {
    pub manual_enabled: bool,
    pub in_busy_meeting: bool,
    pub active: bool,
    pub suppress_tier2_tier3: bool,
    pub hide_mini_widget: bool,
}

pub fn is_in_busy_meeting(slots: &[CalendarSlot], now_utc: DateTime<Utc>) -> bool {
    slots.iter().any(|slot| {
        !slot.hidden_locally
            && slot.status == CalendarSlotStatus::Busy
            && slot.start_at <= now_utc
            && now_utc < slot.end_at
    })
}

pub fn compute_dnd_state(
    manual_enabled: bool,
    in_busy_meeting: bool,
    auto_dnd_meetings: bool,
) -> DndState {
    compute_dnd_state_with_holiday(manual_enabled, in_busy_meeting, auto_dnd_meetings, false)
}

/// Computes DND state including holiday suppression for Tier 2/3 workday and break alerts.
pub fn compute_dnd_state_with_holiday(
    manual_enabled: bool,
    in_busy_meeting: bool,
    auto_dnd_meetings: bool,
    is_holiday_today: bool,
) -> DndState {
    let active = manual_enabled || (auto_dnd_meetings && in_busy_meeting);
    DndState {
        manual_enabled,
        in_busy_meeting,
        active,
        suppress_tier2_tier3: active || is_holiday_today,
        hide_mini_widget: active,
    }
}

/// Suppresses 100% of Tier 2 and Tier 3 alerts when DND is active; Tier 1 stays ambient.
pub fn should_suppress_alert(tier: AlertTier, dnd: &DndState) -> bool {
    match tier {
        AlertTier::Tier1Ambient => false,
        AlertTier::Tier2Toast | AlertTier::Tier3Overlay => dnd.suppress_tier2_tier3,
    }
}
