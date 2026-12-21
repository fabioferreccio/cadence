use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use std::str::FromStr;

use crate::domain::error::DomainError;

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash, PartialOrd, Ord)]
#[serde(rename_all = "snake_case")]
pub enum HolidayScope {
    National,
    State,
    Municipal,
    Custom,
}

impl HolidayScope {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::National => "national",
            Self::State => "state",
            Self::Municipal => "municipal",
            Self::Custom => "custom",
        }
    }

    pub fn precedence_rank(self) -> u8 {
        match self {
            Self::Custom => 1,
            Self::Municipal => 2,
            Self::State => 3,
            Self::National => 4,
        }
    }
}

impl FromStr for HolidayScope {
    type Err = DomainError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "national" => Ok(Self::National),
            "state" => Ok(Self::State),
            "municipal" => Ok(Self::Municipal),
            "custom" => Ok(Self::Custom),
            other => Err(DomainError::InvalidHolidayScope(other.to_string())),
        }
    }
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq, Hash)]
#[serde(rename_all = "snake_case")]
pub enum HolidaySource {
    Brasilapi,
    NagerDate,
    Manual,
}

impl HolidaySource {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Brasilapi => "brasilapi",
            Self::NagerDate => "nager_date",
            Self::Manual => "manual",
        }
    }
}

impl FromStr for HolidaySource {
    type Err = DomainError;

    fn from_str(s: &str) -> Result<Self, Self::Err> {
        match s {
            "brasilapi" => Ok(Self::Brasilapi),
            "nager_date" => Ok(Self::NagerDate),
            "manual" => Ok(Self::Manual),
            other => Err(DomainError::InvalidHolidaySource(other.to_string())),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(deny_unknown_fields)]
pub struct Holiday {
    pub date: String,
    pub country_code: String,
    pub scope: HolidayScope,
    pub name: String,
    pub source: HolidaySource,
}

/// Validates a strict `YYYY-MM-DD` calendar date.
pub fn validate_iso_date(value: &str) -> Result<NaiveDate, DomainError> {
    if value.len() != 10 {
        return Err(DomainError::InvalidDate(value.to_string()));
    }
    let bytes = value.as_bytes();
    if bytes[4] != b'-' || bytes[7] != b'-' {
        return Err(DomainError::InvalidDate(value.to_string()));
    }
    NaiveDate::parse_from_str(value, "%Y-%m-%d")
        .map_err(|_| DomainError::InvalidDate(value.to_string()))
}

/// Validates a strict `YYYY-MM` year-month string.
pub fn validate_year_month(value: &str) -> Result<(i32, u32), DomainError> {
    let bytes = value.as_bytes();
    if bytes.len() != 7 || bytes[4] != b'-' {
        return Err(DomainError::InvalidYearMonth(value.to_string()));
    }
    if !bytes[0..4].iter().all(|b| b.is_ascii_digit())
        || !bytes[5..7].iter().all(|b| b.is_ascii_digit())
    {
        return Err(DomainError::InvalidYearMonth(value.to_string()));
    }
    let year: i32 = value[0..4]
        .parse()
        .map_err(|_| DomainError::InvalidYearMonth(value.to_string()))?;
    let month: u32 = value[5..7]
        .parse()
        .map_err(|_| DomainError::InvalidYearMonth(value.to_string()))?;
    if !(1..=12).contains(&month) {
        return Err(DomainError::InvalidYearMonth(value.to_string()));
    }
    Ok((year, month))
}

/// Validates and normalizes an ISO-3166 alpha-2 country code (`BR`, `US`, `ES`, `IT`, ...).
pub fn validate_country_code(code: &str) -> Result<String, DomainError> {
    let trimmed = code.trim();
    if trimmed.len() != 2 || !trimmed.bytes().all(|b| b.is_ascii_alphabetic()) {
        return Err(DomainError::InvalidCountryCode(code.to_string()));
    }
    Ok(trimmed.to_ascii_uppercase())
}

impl Holiday {
    pub fn validate(&self) -> Result<(), DomainError> {
        validate_iso_date(&self.date)?;
        validate_country_code(&self.country_code)?;
        if self.name.trim().is_empty() {
            return Err(DomainError::InvalidBackup(
                "holiday name cannot be empty".to_string(),
            ));
        }
        Ok(())
    }

    pub fn key(&self) -> (String, String, HolidayScope) {
        (
            self.date.clone(),
            self.country_code.to_ascii_uppercase(),
            self.scope,
        )
    }
}
