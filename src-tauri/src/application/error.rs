use thiserror::Error;

use crate::domain::DomainError;
use crate::infrastructure::db::DbError;

#[derive(Debug, Error)]
pub enum AppError {
    #[error("{0}")]
    Domain(#[from] DomainError),

    #[error("database error: {0}")]
    Db(#[from] DbError),

    #[error("secret store error: {0}")]
    SecretStore(String),

    #[error("provider error: {0}")]
    Provider(String),

    #[error("authentication expired for account: {0}")]
    AuthExpired(String),

    #[error("not found: {0}")]
    NotFound(String),

    #[error("validation error: {0}")]
    Validation(String),

    #[error("feature not implemented in current milestone (planned for {0})")]
    UnsupportedInMilestone(&'static str),
}

impl AppError {
    pub fn code(&self) -> &'static str {
        match self {
            Self::Domain(_) => "DOMAIN_ERROR",
            Self::Db(_) => "DB_ERROR",
            Self::SecretStore(_) => "SECRET_STORE_ERROR",
            Self::Provider(_) => "PROVIDER_ERROR",
            Self::AuthExpired(_) => "AUTH_EXPIRED",
            Self::NotFound(_) => "NOT_FOUND",
            Self::Validation(_) => "VALIDATION_ERROR",
            Self::UnsupportedInMilestone(_) => "UNSUPPORTED_IN_MILESTONE",
        }
    }

    pub fn sanitized_message(&self) -> String {
        sanitize_secret_text(&self.to_string())
    }
}

/// Redacts bearer tokens and OAuth/PAT secret fields from any error or log string.
pub fn sanitize_secret_text(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    let mut i = 0;
    let bytes = input.as_bytes();
    let lower = input.to_ascii_lowercase();
    let lower_bytes = lower.as_bytes();

    const MARKERS: &[&str] = &[
        "bearer ",
        "access_token=",
        "refresh_token=",
        "client_secret=",
        "token=",
        "authorization:",
    ];

    while i < bytes.len() {
        let mut matched: Option<&str> = None;
        for marker in MARKERS {
            if lower_bytes[i..].starts_with(marker.as_bytes()) {
                matched = Some(marker);
                break;
            }
        }
        if let Some(marker) = matched {
            out.push_str(&input[i..i + marker.len()]);
            out.push_str("[REDACTED]");
            i += marker.len();
            while i < bytes.len() {
                let b = bytes[i];
                if b.is_ascii_whitespace() || b == b'&' || b == b'"' || b == b'\'' || b == b',' {
                    break;
                }
                i += 1;
            }
        } else {
            let ch = input[i..].chars().next().unwrap_or('\0');
            out.push(ch);
            i += ch.len_utf8();
        }
    }
    out
}
