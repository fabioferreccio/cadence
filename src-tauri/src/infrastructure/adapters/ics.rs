use std::time::Duration as StdDuration;

use chrono::{DateTime, NaiveDate, NaiveDateTime, NaiveTime, TimeZone, Utc};
use reqwest::Client;
use url::Url;

use crate::application::error::AppError;
use crate::application::ports::{AuthStatus, BoxFuture, CalendarProvider, FetchedCalendarEvent};
use crate::domain::{CalendarSlotStatus, RsvpStatus};

const MAX_TITLE_CHARS: usize = 200;

/// Unfolds RFC 5545 folded content lines (CRLF/LF followed by a single space or tab).
pub fn unfold_ics_lines(raw: &str) -> Vec<String> {
    let normalized = raw.replace("\r\n", "\n").replace('\r', "\n");
    let mut lines: Vec<String> = Vec::new();
    for line in normalized.split('\n') {
        if let Some(stripped) = line.strip_prefix(' ').or_else(|| line.strip_prefix('\t')) {
            if let Some(last) = lines.last_mut() {
                last.push_str(stripped);
                continue;
            }
        }
        lines.push(line.to_string());
    }
    lines
}

/// Sanitizes untrusted calendar text (strips control chars, unescapes RFC 5545 escapes, bounds length).
fn sanitize_ics_text(value: &str) -> String {
    let mut out = String::with_capacity(value.len());
    let mut chars = value.chars();
    while let Some(ch) = chars.next() {
        if ch == '\\' {
            match chars.next() {
                Some('n') | Some('N') => out.push(' '),
                Some(',') => out.push(','),
                Some(';') => out.push(';'),
                Some('\\') => out.push('\\'),
                Some(other) if !other.is_control() => {
                    out.push(other);
                }
                Some(_) => {}
                None => {}
            }
        } else if ch.is_control() {
            out.push(' ');
        } else {
            out.push(ch);
        }
    }
    let collapsed = out.split_whitespace().collect::<Vec<_>>().join(" ");
    collapsed.chars().take(MAX_TITLE_CHARS).collect()
}

/// Parses an RFC 5545 datetime or date value (`YYYYMMDDTHHMMSSZ`, `YYYYMMDDTHHMMSS`, or `YYYYMMDD`) into UTC.
pub fn parse_ics_datetime(value: &str) -> Option<DateTime<Utc>> {
    let trimmed = value.trim();
    if let Some(utc_str) = trimmed.strip_suffix('Z') {
        if let Ok(ndt) = NaiveDateTime::parse_from_str(utc_str, "%Y%m%dT%H%M%S") {
            return Some(Utc.from_utc_datetime(&ndt));
        }
        if let Ok(ndt) = NaiveDateTime::parse_from_str(utc_str, "%Y%m%dT%H%M") {
            return Some(Utc.from_utc_datetime(&ndt));
        }
    }
    if let Ok(ndt) = NaiveDateTime::parse_from_str(trimmed, "%Y%m%dT%H%M%S") {
        return Some(Utc.from_utc_datetime(&ndt));
    }
    if let Ok(ndt) = NaiveDateTime::parse_from_str(trimmed, "%Y%m%dT%H%M") {
        return Some(Utc.from_utc_datetime(&ndt));
    }
    if let Ok(date) = NaiveDate::parse_from_str(trimmed, "%Y%m%d") {
        return Some(Utc.from_utc_datetime(&date.and_time(NaiveTime::MIN)));
    }
    if let Ok(dt) = DateTime::parse_from_rfc3339(trimmed) {
        return Some(dt.with_timezone(&Utc));
    }
    None
}

/// Pure RFC 5545 `VEVENT` parser treating all fields strictly as untrusted data.
pub fn parse_ics(raw: &str) -> Vec<FetchedCalendarEvent> {
    let lines = unfold_ics_lines(raw);
    let mut events = Vec::new();

    let mut in_event = false;
    let mut uid: Option<String> = None;
    let mut summary: Option<String> = None;
    let mut dtstart: Option<DateTime<Utc>> = None;
    let mut dtend: Option<DateTime<Utc>> = None;
    let mut is_cancelled = false;
    let mut is_tentative = false;
    let mut is_transparent = false;

    for line in lines {
        let trimmed = line.trim();
        if trimmed.eq_ignore_ascii_case("BEGIN:VEVENT") {
            in_event = true;
            uid = None;
            summary = None;
            dtstart = None;
            dtend = None;
            is_cancelled = false;
            is_tentative = false;
            is_transparent = false;
            continue;
        }
        if trimmed.eq_ignore_ascii_case("END:VEVENT") {
            if in_event && !is_cancelled {
                if let (Some(start_at), Some(end_at)) = (dtstart, dtend) {
                    if end_at > start_at {
                        let external_id = uid
                            .clone()
                            .filter(|s| !s.is_empty())
                            .unwrap_or_else(|| format!("ics-{}", start_at.timestamp()));
                        let title = summary
                            .clone()
                            .filter(|s| !s.is_empty())
                            .unwrap_or_else(|| "Untitled Event".to_string());
                        let status = if is_transparent {
                            CalendarSlotStatus::Free
                        } else if is_tentative {
                            CalendarSlotStatus::Tentative
                        } else {
                            CalendarSlotStatus::Busy
                        };
                        let rsvp_status = if is_tentative {
                            RsvpStatus::Tentative
                        } else {
                            RsvpStatus::Accepted
                        };
                        events.push(FetchedCalendarEvent {
                            external_id,
                            title,
                            start_at,
                            end_at,
                            status,
                            rsvp_status,
                        });
                    }
                }
            }
            in_event = false;
            continue;
        }
        if !in_event {
            continue;
        }

        let Some((key_with_params, value)) = line.split_once(':') else {
            continue;
        };
        let prop_name = key_with_params
            .split(';')
            .next()
            .unwrap_or("")
            .trim()
            .to_ascii_uppercase();

        match prop_name.as_str() {
            "UID" => uid = Some(sanitize_ics_text(value)),
            "SUMMARY" => summary = Some(sanitize_ics_text(value)),
            "DTSTART" => dtstart = parse_ics_datetime(value),
            "DTEND" => dtend = parse_ics_datetime(value),
            "STATUS" => {
                let upper = value.trim().to_ascii_uppercase();
                if upper == "CANCELLED" {
                    is_cancelled = true;
                } else if upper == "TENTATIVE" {
                    is_tentative = true;
                }
            }
            "TRANSP" if value.trim().eq_ignore_ascii_case("TRANSPARENT") => {
                is_transparent = true;
            }
            _ => {}
        }
    }

    events
}

/// Read-only universal ICS calendar adapter supporting `https://`, `http://`, `file://`, and local paths.
pub struct IcsFeedAdapter {
    client: Client,
}

impl Default for IcsFeedAdapter {
    fn default() -> Self {
        Self::new()
    }
}

impl IcsFeedAdapter {
    pub fn new() -> Self {
        let client = Client::builder()
            .timeout(StdDuration::from_secs(10))
            .build()
            .unwrap_or_else(|_| Client::new());
        Self { client }
    }

    async fn load_raw_feed(&self, source: &str) -> Result<String, AppError> {
        if source.starts_with("https://") || source.starts_with("http://") {
            let resp = self
                .client
                .get(source)
                .send()
                .await
                .map_err(|e| AppError::Provider(format!("ICS HTTP fetch failed: {e}")))?;
            if !resp.status().is_success() {
                return Err(AppError::Provider(format!(
                    "ICS feed returned HTTP {}",
                    resp.status()
                )));
            }
            resp.text()
                .await
                .map_err(|e| AppError::Provider(format!("failed to read ICS body: {e}")))
        } else if source.starts_with("file://") {
            let url = Url::parse(source)
                .map_err(|e| AppError::Validation(format!("invalid file URL: {e}")))?;
            let path = url.to_file_path().map_err(|_| {
                AppError::Validation("file URL cannot be converted to path".to_string())
            })?;
            let is_ics = path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("ics"))
                .unwrap_or(false);
            if !is_ics {
                return Err(AppError::Validation(
                    "local calendar source must use a .ics file extension".to_string(),
                ));
            }
            std::fs::read_to_string(&path)
                .map_err(|e| AppError::Provider(format!("failed to read local ICS file: {e}")))
        } else {
            let path = std::path::Path::new(source);
            let is_ics = path
                .extension()
                .and_then(|e| e.to_str())
                .map(|e| e.eq_ignore_ascii_case("ics"))
                .unwrap_or(false);
            if !is_ics {
                return Err(AppError::Validation(
                    "local calendar source must use a .ics file extension".to_string(),
                ));
            }
            std::fs::read_to_string(path)
                .map_err(|e| AppError::Provider(format!("failed to read local ICS file: {e}")))
        }
    }
}

impl CalendarProvider for IcsFeedAdapter {
    fn authenticate<'a>(
        &'a self,
        _account_id: &'a str,
    ) -> BoxFuture<'a, Result<AuthStatus, AppError>> {
        Box::pin(async { Ok(AuthStatus::Connected) })
    }

    fn fetch_events<'a>(
        &'a self,
        _account_id: &'a str,
        base_url: Option<&'a str>,
        start_utc: DateTime<Utc>,
        end_utc: DateTime<Utc>,
    ) -> BoxFuture<'a, Result<Vec<FetchedCalendarEvent>, AppError>> {
        Box::pin(async move {
            let source = base_url
                .filter(|s| !s.trim().is_empty())
                .ok_or_else(|| AppError::Validation("ICS account missing feed URL".to_string()))?;
            let raw = self.load_raw_feed(source).await?;
            let events = parse_ics(&raw)
                .into_iter()
                .filter(|ev| ev.end_at > start_utc && ev.start_at < end_utc)
                .collect();
            Ok(events)
        })
    }
}
