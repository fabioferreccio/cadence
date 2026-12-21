use std::collections::HashMap;
use std::sync::{Arc, Mutex};

use crate::application::error::AppError;
use crate::application::ports::SecretStore;

pub const KEYRING_SERVICE: &str = "com.ferreccio.cadence";

/// OS Keychain secret store (Windows Credential Manager / macOS Keychain / Linux Secret Service).
#[derive(Debug, Default)]
pub struct OsKeychainSecretStore;

impl OsKeychainSecretStore {
    pub fn new() -> Self {
        Self
    }
}

impl SecretStore for OsKeychainSecretStore {
    fn get_secret(&self, key: &str) -> Result<Option<String>, AppError> {
        let entry = keyring::Entry::new(KEYRING_SERVICE, key)
            .map_err(|e| AppError::SecretStore(format!("failed to open keychain entry: {e}")))?;
        match entry.get_password() {
            Ok(secret) => Ok(Some(secret)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(AppError::SecretStore(format!("failed to read secret: {e}"))),
        }
    }

    fn set_secret(&self, key: &str, value: &str) -> Result<(), AppError> {
        let entry = keyring::Entry::new(KEYRING_SERVICE, key)
            .map_err(|e| AppError::SecretStore(format!("failed to open keychain entry: {e}")))?;
        entry
            .set_password(value)
            .map_err(|e| AppError::SecretStore(format!("failed to write secret: {e}")))
    }

    fn delete_secret(&self, key: &str) -> Result<(), AppError> {
        let entry = keyring::Entry::new(KEYRING_SERVICE, key)
            .map_err(|e| AppError::SecretStore(format!("failed to open keychain entry: {e}")))?;
        match entry.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(AppError::SecretStore(format!(
                "failed to delete secret: {e}"
            ))),
        }
    }
}

/// Thread-safe in-memory secret store strictly for tests and headless verification.
#[derive(Debug, Clone, Default)]
pub struct InMemorySecretStore {
    secrets: Arc<Mutex<HashMap<String, String>>>,
}

impl InMemorySecretStore {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn contains_key(&self, key: &str) -> bool {
        self.secrets
            .lock()
            .map(|m| m.contains_key(key))
            .unwrap_or(false)
    }
}

impl SecretStore for InMemorySecretStore {
    fn get_secret(&self, key: &str) -> Result<Option<String>, AppError> {
        let map = self.secrets.lock().map_err(|_| {
            AppError::SecretStore("in-memory secret store lock poisoned".to_string())
        })?;
        Ok(map.get(key).cloned())
    }

    fn set_secret(&self, key: &str, value: &str) -> Result<(), AppError> {
        let mut map = self.secrets.lock().map_err(|_| {
            AppError::SecretStore("in-memory secret store lock poisoned".to_string())
        })?;
        map.insert(key.to_string(), value.to_string());
        Ok(())
    }

    fn delete_secret(&self, key: &str) -> Result<(), AppError> {
        let mut map = self.secrets.lock().map_err(|_| {
            AppError::SecretStore("in-memory secret store lock poisoned".to_string())
        })?;
        map.remove(key);
        Ok(())
    }
}
