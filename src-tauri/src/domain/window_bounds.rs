use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct MonitorRect {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub struct WidgetBounds {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

/// Clamps saved floating mini-widget coordinates back onto the primary monitor
/// when the previously active secondary monitor is disconnected or bounds fall off-screen.
pub fn clamp_widget_position(
    saved_x: i32,
    saved_y: i32,
    width: i32,
    height: i32,
    monitors: &[MonitorRect],
) -> WidgetBounds {
    let target = monitors
        .iter()
        .find(|m| m.is_primary)
        .or_else(|| monitors.first());

    let Some(target) = target else {
        return WidgetBounds {
            x: saved_x.max(0),
            y: saved_y.max(0),
            width,
            height,
        };
    };

    let fits_any = monitors.iter().any(|m| {
        saved_x >= m.x
            && saved_y >= m.y
            && saved_x.saturating_add(width) <= m.x.saturating_add(m.width)
            && saved_y.saturating_add(height) <= m.y.saturating_add(m.height)
    });

    if fits_any {
        return WidgetBounds {
            x: saved_x,
            y: saved_y,
            width,
            height,
        };
    }

    let max_x = target.x.saturating_add((target.width - width).max(0));
    let max_y = target.y.saturating_add((target.height - height).max(0));

    WidgetBounds {
        x: saved_x.clamp(target.x, max_x),
        y: saved_y.clamp(target.y, max_y),
        width,
        height,
    }
}
