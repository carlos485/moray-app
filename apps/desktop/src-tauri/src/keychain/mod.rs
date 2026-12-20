mod store;

use keyring::Entry;

use store::SecretStore;

pub use store::KeychainError;

const KEYCHAIN_SERVICE: &str = "app.moray.desktop";

/// Credential slots in the operating system keychain, scoped to this app's service name.
struct SystemKeychain;

impl SystemKeychain {
    fn entry(name: &str) -> Result<Entry, KeychainError> {
        Entry::new(KEYCHAIN_SERVICE, name).map_err(|error| KeychainError::Store(error.to_string()))
    }
}

impl SecretStore for SystemKeychain {
    fn get(&self, name: &str) -> Result<Option<String>, KeychainError> {
        match Self::entry(name)?.get_password() {
            Ok(value) => Ok(Some(value)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(error) => Err(KeychainError::Store(error.to_string())),
        }
    }

    fn set(&self, name: &str, value: &str) -> Result<(), KeychainError> {
        Self::entry(name)?
            .set_password(value)
            .map_err(|error| KeychainError::Store(error.to_string()))
    }

    fn delete(&self, name: &str) -> Result<(), KeychainError> {
        match Self::entry(name)?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(error) => Err(KeychainError::Store(error.to_string())),
        }
    }
}

#[tauri::command]
pub fn keychain_get(key: String) -> Result<Option<String>, KeychainError> {
    store::read_value(&SystemKeychain, &key)
}

#[tauri::command]
pub fn keychain_set(key: String, value: String) -> Result<(), KeychainError> {
    store::write_value(&SystemKeychain, &key, &value)
}

#[tauri::command]
pub fn keychain_delete(key: String) -> Result<(), KeychainError> {
    store::delete_value(&SystemKeychain, &key)
}

pub fn read_secret(key: &str) -> Result<Option<String>, KeychainError> {
    store::read_value(&SystemKeychain, key)
}

pub fn write_secret(key: &str, value: &str) -> Result<(), KeychainError> {
    store::write_value(&SystemKeychain, key, value)
}

pub fn delete_secret(key: &str) -> Result<(), KeychainError> {
    store::delete_value(&SystemKeychain, key)
}
