use serde::{Deserialize, Serialize};
use std::str::FromStr;

use crate::domain::error::DomainError;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
pub enum Locale {
    #[serde(rename = "pt-BR")]
    PtBr,
    #[serde(rename = "en")]
    En,
    #[serde(rename = "es")]
    Es,
    #[serde(rename = "it")]
    It,
}

impl Locale {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::PtBr => "pt-BR",
            Self::En => "en",
            Self::Es => "es",
            Self::It => "it",
        }
    }

    pub fn default_country_code(self) -> &'static str {
        match self {
            Self::PtBr => "BR",
            Self::En => "US",
            Self::Es => "ES",
            Self::It => "IT",
        }
    }
}

impl FromStr for Locale {
    type Err = DomainError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "pt-BR" => Ok(Self::PtBr),
            "en" => Ok(Self::En),
            "es" => Ok(Self::Es),
            "it" => Ok(Self::It),
            other => Err(DomainError::InvalidLocale(other.to_string())),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum ThemeMode {
    System,
    Dark,
    Light,
}

impl ThemeMode {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::System => "system",
            Self::Dark => "dark",
            Self::Light => "light",
        }
    }
}

impl FromStr for ThemeMode {
    type Err = DomainError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "system" => Ok(Self::System),
            "dark" => Ok(Self::Dark),
            "light" => Ok(Self::Light),
            other => Err(DomainError::InvalidTheme(other.to_string())),
        }
    }
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct WorkdaySettings {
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
    pub theme: ThemeMode,
    pub locale: Locale,
    #[serde(default = "default_true")]
    pub auto_orchestrate_workday: bool,
}

impl Default for WorkdaySettings {
    fn default() -> Self {
        Self {
            start_time: "09:00".to_string(),
            end_time: "18:00".to_string(),
            workdays_csv: "1,2,3,4,5".to_string(),
            max_overtime_min: 120,
            country_code: "BR".to_string(),
            pomodoro_min: 25,
            short_break_min: 5,
            long_break_min: 15,
            cycles_before_long: 4,
            water_goal_cups: 8,
            water_cup_ml: 250,
            stretch_goal_count: 4,
            stretch_interval_min: 90,
            bundle_micro_breaks: true,
            coffee_time: "10:15".to_string(),
            coffee_enabled: true,
            lunch_time: "12:00".to_string(),
            lunch_duration_min: 60,
            lunch_tolerance_min: 45,
            snack_time: "16:00".to_string(),
            snack_enabled: true,
            auto_dnd_meetings: true,
            tier3_break_overlay: true,
            widget_fade_idle: true,
            theme: ThemeMode::System,
            locale: Locale::PtBr,
            auto_orchestrate_workday: true,
        }
    }
}

/// Parses a strict `HH:MM` string (00:00..=23:59) into minutes since midnight.
pub fn parse_hh_mm(field: &str, value: &str) -> Result<i64, DomainError> {
    let bytes = value.as_bytes();
    if bytes.len() != 5 || bytes[2] != b':' {
        return Err(DomainError::InvalidTimeFormat {
            field: field.to_string(),
            value: value.to_string(),
        });
    }
    let h_str = &value[0..2];
    let m_str = &value[3..5];
    if !h_str.bytes().all(|b| b.is_ascii_digit()) || !m_str.bytes().all(|b| b.is_ascii_digit()) {
        return Err(DomainError::InvalidTimeFormat {
            field: field.to_string(),
            value: value.to_string(),
        });
    }
    let hour: i64 = h_str.parse().map_err(|_| DomainError::InvalidTimeFormat {
        field: field.to_string(),
        value: value.to_string(),
    })?;
    let minute: i64 = m_str.parse().map_err(|_| DomainError::InvalidTimeFormat {
        field: field.to_string(),
        value: value.to_string(),
    })?;
    if !(0..=23).contains(&hour) || !(0..=59).contains(&minute) {
        return Err(DomainError::InvalidTimeFormat {
            field: field.to_string(),
            value: value.to_string(),
        });
    }
    Ok(hour * 60 + minute)
}

/// Formats minutes since midnight into `HH:MM` wrapping modulo 24h.
pub fn format_hh_mm(total_min: i64) -> String {
    let clamped = total_min.rem_euclid(1440);
    format!("{:02}:{:02}", clamped / 60, clamped % 60)
}

/// Validates `workdays_csv` as a non-empty comma-separated list of unique ISO weekday digits `1..=7`.
pub fn validate_workdays_csv(csv: &str) -> Result<Vec<u8>, DomainError> {
    let trimmed = csv.trim();
    if trimmed.is_empty() {
        return Err(DomainError::InvalidWorkdaysCsv(csv.to_string()));
    }
    let mut seen = [false; 8];
    let mut days = Vec::new();
    for raw_tok in trimmed.split(',') {
        let tok = raw_tok.trim();
        if tok.len() != 1 || !tok.bytes().all(|b| b.is_ascii_digit()) {
            return Err(DomainError::InvalidWorkdaysCsv(csv.to_string()));
        }
        let d = tok.as_bytes()[0] - b'0';
        if !(1..=7).contains(&d) || seen[d as usize] {
            return Err(DomainError::InvalidWorkdaysCsv(csv.to_string()));
        }
        seen[d as usize] = true;
        days.push(d);
    }
    if days.is_empty() {
        return Err(DomainError::InvalidWorkdaysCsv(csv.to_string()));
    }
    Ok(days)
}

impl WorkdaySettings {
    pub fn validate(&self) -> Result<(), DomainError> {
        let start = parse_hh_mm("start_time", &self.start_time)?;
        let end = parse_hh_mm("end_time", &self.end_time)?;
        if end <= start {
            return Err(DomainError::InvalidTimeRange {
                start: self.start_time.clone(),
                end: self.end_time.clone(),
            });
        }
        parse_hh_mm("coffee_time", &self.coffee_time)?;
        parse_hh_mm("lunch_time", &self.lunch_time)?;
        parse_hh_mm("snack_time", &self.snack_time)?;

        let cc = self.country_code.trim();
        if cc.len() != 2 || !cc.bytes().all(|b| b.is_ascii_alphabetic()) {
            return Err(DomainError::InvalidCountryCode(self.country_code.clone()));
        }

        validate_workdays_csv(&self.workdays_csv)?;

        if self.max_overtime_min < 0 {
            return Err(DomainError::InvalidDuration {
                field: "max_overtime_min".to_string(),
                value: self.max_overtime_min,
            });
        }
        if self.pomodoro_min <= 0 {
            return Err(DomainError::InvalidDuration {
                field: "pomodoro_min".to_string(),
                value: self.pomodoro_min,
            });
        }
        if self.short_break_min <= 0 {
            return Err(DomainError::InvalidDuration {
                field: "short_break_min".to_string(),
                value: self.short_break_min,
            });
        }
        if self.long_break_min <= 0 {
            return Err(DomainError::InvalidDuration {
                field: "long_break_min".to_string(),
                value: self.long_break_min,
            });
        }
        if self.cycles_before_long <= 0 {
            return Err(DomainError::InvalidDuration {
                field: "cycles_before_long".to_string(),
                value: self.cycles_before_long,
            });
        }
        if self.water_goal_cups <= 0 {
            return Err(DomainError::InvalidDuration {
                field: "water_goal_cups".to_string(),
                value: self.water_goal_cups,
            });
        }
        if self.water_cup_ml <= 0 {
            return Err(DomainError::InvalidDuration {
                field: "water_cup_ml".to_string(),
                value: self.water_cup_ml,
            });
        }
        if self.stretch_goal_count < 0 {
            return Err(DomainError::InvalidDuration {
                field: "stretch_goal_count".to_string(),
                value: self.stretch_goal_count,
            });
        }
        if self.stretch_interval_min <= 0 {
            return Err(DomainError::InvalidDuration {
                field: "stretch_interval_min".to_string(),
                value: self.stretch_interval_min,
            });
        }
        if self.lunch_duration_min < 0 {
            return Err(DomainError::InvalidDuration {
                field: "lunch_duration_min".to_string(),
                value: self.lunch_duration_min,
            });
        }
        if self.lunch_tolerance_min < 0 {
            return Err(DomainError::InvalidDuration {
                field: "lunch_tolerance_min".to_string(),
                value: self.lunch_tolerance_min,
            });
        }
        Ok(())
    }

    pub fn start_min(&self) -> Result<i64, DomainError> {
        parse_hh_mm("start_time", &self.start_time)
    }

    pub fn end_min(&self) -> Result<i64, DomainError> {
        parse_hh_mm("end_time", &self.end_time)
    }

    pub fn lunch_start_min(&self) -> Result<i64, DomainError> {
        parse_hh_mm("lunch_time", &self.lunch_time)
    }

    pub fn target_work_min(&self) -> i64 {
        let start = parse_hh_mm("start_time", &self.start_time).unwrap_or(9 * 60);
        let end = parse_hh_mm("end_time", &self.end_time).unwrap_or(18 * 60);
        let span = (end - start).max(0);
        (span - self.lunch_duration_min).max(0)
    }

    /// Returns true if the given ISO weekday (`1 = Mon ..= 7 = Sun`) is configured as a workday.
    pub fn is_workday(&self, iso_weekday: u8) -> bool {
        validate_workdays_csv(&self.workdays_csv)
            .map(|days| days.contains(&iso_weekday))
            .unwrap_or((1..=5).contains(&iso_weekday))
    }
}
