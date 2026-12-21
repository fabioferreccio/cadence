use thiserror::Error;

#[derive(Debug, Error, Clone, PartialEq, Eq)]
pub enum DomainError {
    #[error("invalid HH:MM time for {field}: '{value}'")]
    InvalidTimeFormat { field: String, value: String },

    #[error("invalid time range: start '{start}' must be before end '{end}'")]
    InvalidTimeRange { start: String, end: String },

    #[error("invalid duration for {field}: {value}")]
    InvalidDuration { field: String, value: i64 },

    #[error("invalid locale: '{0}'")]
    InvalidLocale(String),

    #[error("invalid theme mode: '{0}'")]
    InvalidTheme(String),

    #[error("invalid country code: '{0}'")]
    InvalidCountryCode(String),

    #[error("invalid workday date: '{0}'")]
    InvalidWorkdayDate(String),

    #[error("invalid timecard punch '{punch}' while status is '{from}'")]
    InvalidPunchTransition { from: String, punch: String },

    #[error("invalid overtime minutes: {0} (must be between 1 and 720)")]
    InvalidOvertimeMinutes(i64),

    #[error("invalid snooze minutes: {0} (must be between 1 and 120)")]
    InvalidSnoozeMinutes(i64),
}
