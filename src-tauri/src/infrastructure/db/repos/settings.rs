use rusqlite::{params, OptionalExtension};
use serde::{Deserialize, Serialize};

use crate::infrastructure::db::connection::{Database, DbError};
use crate::infrastructure::db::repos::now_utc_iso;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SettingsRecord {
    pub start_time: String,
    pub end_time: String,
    pub workdays_csv: String,
    pub max_overtime_min: i64,
    pub country_code: String,
    pub pomodoro_min: i64,
    pub short_break_min: i64,
    pub long_break_min: i64,
    pub cycles_before_long: i64,
    pub water_goal_cups: i64,
    pub water_cup_ml: i64,
    pub stretch_goal_count: i64,
    pub stretch_interval_min: i64,
    pub bundle_micro_breaks: bool,
    pub coffee_time: String,
    pub coffee_enabled: bool,
    pub lunch_time: String,
    pub lunch_duration_min: i64,
    pub lunch_tolerance_min: i64,
    pub snack_time: String,
    pub snack_enabled: bool,
    pub auto_dnd_meetings: bool,
    pub tier3_break_overlay: bool,
    pub widget_fade_idle: bool,
    pub theme: String,
    pub locale: String,
    pub auto_orchestrate_workday: bool,
}

pub struct SettingsRepo {
    db: Database,
}

impl SettingsRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn get(&self) -> Result<SettingsRecord, DbError> {
        let conn = self.db.lock()?;
        let row = conn.query_row(
            "SELECT start_time, end_time, workdays_csv, max_overtime_min, country_code,
                    pomodoro_min, short_break_min, long_break_min, cycles_before_long,
                    water_goal_cups, water_cup_ml, stretch_goal_count, stretch_interval_min,
                    bundle_micro_breaks, coffee_time, coffee_enabled, lunch_time,
                    lunch_duration_min, lunch_tolerance_min, snack_time, snack_enabled,
                    auto_dnd_meetings, tier3_break_overlay, widget_fade_idle, theme, locale,
                    auto_orchestrate_workday
             FROM workday_settings
             WHERE id = 1",
            [],
            |r| {
                Ok(SettingsRecord {
                    start_time: r.get(0)?,
                    end_time: r.get(1)?,
                    workdays_csv: r.get(2)?,
                    max_overtime_min: r.get(3)?,
                    country_code: r.get(4)?,
                    pomodoro_min: r.get(5)?,
                    short_break_min: r.get(6)?,
                    long_break_min: r.get(7)?,
                    cycles_before_long: r.get(8)?,
                    water_goal_cups: r.get(9)?,
                    water_cup_ml: r.get(10)?,
                    stretch_goal_count: r.get(11)?,
                    stretch_interval_min: r.get(12)?,
                    bundle_micro_breaks: r.get::<_, i64>(13)? != 0,
                    coffee_time: r.get(14)?,
                    coffee_enabled: r.get::<_, i64>(15)? != 0,
                    lunch_time: r.get(16)?,
                    lunch_duration_min: r.get(17)?,
                    lunch_tolerance_min: r.get(18)?,
                    snack_time: r.get(19)?,
                    snack_enabled: r.get::<_, i64>(20)? != 0,
                    auto_dnd_meetings: r.get::<_, i64>(21)? != 0,
                    tier3_break_overlay: r.get::<_, i64>(22)? != 0,
                    widget_fade_idle: r.get::<_, i64>(23)? != 0,
                    theme: r.get(24)?,
                    locale: r.get(25)?,
                    auto_orchestrate_workday: r.get::<_, i64>(26)? != 0,
                })
            },
        )?;
        Ok(row)
    }

    pub fn save(&self, s: &SettingsRecord) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "UPDATE workday_settings SET
               start_time = ?1,
               end_time = ?2,
               workdays_csv = ?3,
               max_overtime_min = ?4,
               country_code = ?5,
               pomodoro_min = ?6,
               short_break_min = ?7,
               long_break_min = ?8,
               cycles_before_long = ?9,
               water_goal_cups = ?10,
               water_cup_ml = ?11,
               stretch_goal_count = ?12,
               stretch_interval_min = ?13,
               bundle_micro_breaks = ?14,
               coffee_time = ?15,
               coffee_enabled = ?16,
               lunch_time = ?17,
               lunch_duration_min = ?18,
               lunch_tolerance_min = ?19,
               snack_time = ?20,
               snack_enabled = ?21,
               auto_dnd_meetings = ?22,
               tier3_break_overlay = ?23,
               widget_fade_idle = ?24,
               theme = ?25,
               locale = ?26,
               auto_orchestrate_workday = ?27
             WHERE id = 1",
            params![
                s.start_time,
                s.end_time,
                s.workdays_csv,
                s.max_overtime_min,
                s.country_code,
                s.pomodoro_min,
                s.short_break_min,
                s.long_break_min,
                s.cycles_before_long,
                s.water_goal_cups,
                s.water_cup_ml,
                s.stretch_goal_count,
                s.stretch_interval_min,
                i64::from(s.bundle_micro_breaks),
                s.coffee_time,
                i64::from(s.coffee_enabled),
                s.lunch_time,
                s.lunch_duration_min,
                s.lunch_tolerance_min,
                s.snack_time,
                i64::from(s.snack_enabled),
                i64::from(s.auto_dnd_meetings),
                i64::from(s.tier3_break_overlay),
                i64::from(s.widget_fade_idle),
                s.theme,
                s.locale,
                i64::from(s.auto_orchestrate_workday),
            ],
        )?;
        Ok(())
    }
}

pub struct UiPrefRepo {
    db: Database,
}

impl UiPrefRepo {
    pub fn new(db: Database) -> Self {
        Self { db }
    }

    pub fn get(&self, key: &str) -> Result<Option<String>, DbError> {
        let conn = self.db.lock()?;
        let val = conn
            .query_row(
                "SELECT value FROM ui_preferences WHERE key = ?1",
                params![key],
                |r| r.get(0),
            )
            .optional()?;
        Ok(val)
    }

    pub fn set(&self, key: &str, value: &str) -> Result<(), DbError> {
        let conn = self.db.lock()?;
        conn.execute(
            "INSERT INTO ui_preferences (key, value, updated_at)
             VALUES (?1, ?2, ?3)
             ON CONFLICT(key) DO UPDATE SET
               value = excluded.value,
               updated_at = excluded.updated_at",
            params![key, value, now_utc_iso()],
        )?;
        Ok(())
    }
}
