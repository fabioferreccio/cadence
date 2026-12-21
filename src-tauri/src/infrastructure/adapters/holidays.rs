use std::time::Duration;

use serde::Deserialize;

use crate::application::error::AppError;
use crate::application::ports::BoxFuture;
pub use crate::application::ports::HolidayProvider;
use crate::domain::{
    validate_country_code, validate_iso_date, Holiday, HolidayScope, HolidaySource,
};

#[derive(Debug, Deserialize)]
struct BrasilApiHolidayItem {
    date: String,
    name: String,
    #[serde(rename = "type", default)]
    holiday_type: Option<String>,
}

#[derive(Debug, Deserialize)]
struct NagerDateHolidayItem {
    date: String,
    #[serde(rename = "localName")]
    local_name: Option<String>,
    name: String,
    #[serde(default)]
    global: bool,
}

/// Pure parser for BrasilAPI `/api/feriados/v1/{year}` JSON responses.
pub fn parse_brasilapi_json(raw_json: &str, country_code: &str) -> Result<Vec<Holiday>, AppError> {
    let cc = validate_country_code(country_code)?;
    let items: Vec<BrasilApiHolidayItem> = serde_json::from_str(raw_json)
        .map_err(|e| AppError::Provider(format!("invalid BrasilAPI holiday JSON: {e}")))?;

    let mut out = Vec::with_capacity(items.len());
    for item in items {
        if validate_iso_date(&item.date).is_err() {
            continue;
        }
        let name = item.name.trim();
        if name.is_empty() {
            continue;
        }
        let scope = match item.holiday_type.as_deref() {
            Some("state") => HolidayScope::State,
            Some("municipal") => HolidayScope::Municipal,
            _ => HolidayScope::National,
        };
        out.push(Holiday {
            date: item.date,
            country_code: cc.clone(),
            scope,
            name: name.to_string(),
            source: HolidaySource::Brasilapi,
        });
    }
    Ok(out)
}

/// Pure parser for Nager.Date `/api/v3/PublicHolidays/{year}/{country_code}` JSON responses.
pub fn parse_nager_date_json(raw_json: &str, country_code: &str) -> Result<Vec<Holiday>, AppError> {
    let cc = validate_country_code(country_code)?;
    let items: Vec<NagerDateHolidayItem> = serde_json::from_str(raw_json)
        .map_err(|e| AppError::Provider(format!("invalid Nager.Date holiday JSON: {e}")))?;

    let mut out = Vec::with_capacity(items.len());
    for item in items {
        if validate_iso_date(&item.date).is_err() {
            continue;
        }
        let name = item
            .local_name
            .as_deref()
            .filter(|s| !s.trim().is_empty())
            .unwrap_or(&item.name)
            .trim();
        if name.is_empty() {
            continue;
        }
        let scope = if item.global {
            HolidayScope::National
        } else {
            HolidayScope::State
        };
        out.push(Holiday {
            date: item.date,
            country_code: cc.clone(),
            scope,
            name: name.to_string(),
            source: HolidaySource::NagerDate,
        });
    }
    Ok(out)
}

/// Real HTTP public holiday adapter: BrasilAPI for `BR`, Nager.Date otherwise (10s timeout).
pub struct PublicHolidayAdapter {
    client: reqwest::Client,
}

impl Default for PublicHolidayAdapter {
    fn default() -> Self {
        Self::new()
    }
}

impl PublicHolidayAdapter {
    pub fn new() -> Self {
        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(10))
            .build()
            .unwrap_or_else(|_| reqwest::Client::new());
        Self { client }
    }
}

impl HolidayProvider for PublicHolidayAdapter {
    fn fetch_holidays<'a>(
        &'a self,
        year: i32,
        country_code: &'a str,
    ) -> BoxFuture<'a, Result<Vec<Holiday>, AppError>> {
        let cc_raw = country_code.to_string();
        Box::pin(async move {
            let cc = validate_country_code(&cc_raw)?;
            let is_br = cc == "BR";
            let url = if is_br {
                format!("https://brasilapi.com.br/api/feriados/v1/{year}")
            } else {
                format!("https://date.nager.at/api/v3/PublicHolidays/{year}/{cc}")
            };

            let resp = self
                .client
                .get(&url)
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("holiday sync request failed: {e}")))?;

            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "holiday API returned HTTP {}",
                    resp.status().as_u16()
                )));
            }

            let body = resp
                .text()
                .await
                .map_err(|e| AppError::Provider(format!("holiday API body read failed: {e}")))?;

            if is_br {
                parse_brasilapi_json(&body, &cc)
            } else {
                parse_nager_date_json(&body, &cc)
            }
        })
    }
}
