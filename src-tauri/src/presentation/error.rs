use serde::Serialize;

use crate::application::error::{sanitize_secret_text, AppError};

#[derive(Debug, Clone, Serialize)]
pub struct CommandError {
    pub code: String,
    pub message: String,
}

impl From<AppError> for CommandError {
    fn from(err: AppError) -> Self {
        Self {
            code: err.code().to_string(),
            message: err.sanitized_message(),
        }
    }
}

impl CommandError {
    pub fn internal(message: impl Into<String>) -> Self {
        Self {
            code: "INTERNAL_ERROR".to_string(),
            message: sanitize_secret_text(&message.into()),
        }
    }
}
