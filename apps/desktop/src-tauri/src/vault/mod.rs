mod crypto;
mod error;
mod recovery_code;
mod service;
mod session;

use std::time::Instant;

use tauri::State;

use crate::biometric::SystemBiometric;
use crate::keychain;

pub use crypto::{KdfCost, SealedValue, VaultRecord};
pub use error::VaultError;
pub use service::{
    BiometricVerifier, CreatedVaultOutput, Credential, KeyStorage, VaultService, VaultStatus,
};

/// Vault keys live in the system keychain next to the session tokens.
struct KeychainStorage;

impl KeyStorage for KeychainStorage {
    fn load(&self, name: &str) -> Result<Option<String>, VaultError> {
        keychain::read_secret(name).map_err(storage_error)
    }

    fn save(&self, name: &str, value: &str) -> Result<(), VaultError> {
        keychain::write_secret(name, value).map_err(storage_error)
    }

    fn remove(&self, name: &str) -> Result<(), VaultError> {
        keychain::delete_secret(name).map_err(storage_error)
    }
}

fn storage_error(error: keychain::KeychainError) -> VaultError {
    VaultError::Storage {
        message: error.to_string(),
    }
}

pub fn system_vault() -> VaultService {
    VaultService::new(
        Box::new(KeychainStorage),
        Box::new(SystemBiometric),
        KdfCost::standard(),
    )
}

#[tauri::command]
pub fn vault_status(
    vault: State<'_, VaultService>,
    user_id: String,
) -> Result<VaultStatus, VaultError> {
    vault.status(&user_id, Instant::now())
}

#[tauri::command]
pub async fn vault_create(
    vault: State<'_, VaultService>,
    user_id: String,
    master_key: String,
) -> Result<CreatedVaultOutput, VaultError> {
    vault.create(&user_id, &master_key, Instant::now())
}

#[tauri::command]
pub async fn vault_open(
    vault: State<'_, VaultService>,
    user_id: String,
    credential: Credential,
    record: VaultRecord,
) -> Result<(), VaultError> {
    vault.open(&user_id, &credential, &record, Instant::now())
}

#[tauri::command]
pub async fn vault_unlock_biometric(
    vault: State<'_, VaultService>,
    user_id: String,
    reason: String,
) -> Result<(), VaultError> {
    vault.unlock_with_biometric(&user_id, &reason, Instant::now())
}

#[tauri::command]
pub async fn vault_enable_biometric(
    vault: State<'_, VaultService>,
    user_id: String,
    reason: String,
) -> Result<(), VaultError> {
    vault.enable_biometric(&user_id, &reason, Instant::now())
}

#[tauri::command]
pub fn vault_disable_biometric(
    vault: State<'_, VaultService>,
    user_id: String,
) -> Result<(), VaultError> {
    vault.disable_biometric(&user_id)
}

#[tauri::command]
pub fn vault_lock(vault: State<'_, VaultService>) {
    vault.lock();
}

#[tauri::command]
pub fn vault_set_lock_with_system(vault: State<'_, VaultService>, enabled: bool) {
    vault.set_lock_with_system(enabled);
}

#[tauri::command]
pub fn vault_set_session_minutes(vault: State<'_, VaultService>, minutes: u64) {
    vault.set_session_minutes(minutes);
}

#[tauri::command]
pub async fn vault_change_master_key(
    vault: State<'_, VaultService>,
    user_id: String,
    current: Credential,
    new_master_key: String,
    record: VaultRecord,
) -> Result<VaultRecord, VaultError> {
    vault.change_master_key(&user_id, &current, &new_master_key, &record, Instant::now())
}

#[tauri::command]
pub async fn vault_renew_recovery_code(
    vault: State<'_, VaultService>,
    user_id: String,
    current: Credential,
    record: VaultRecord,
) -> Result<CreatedVaultOutput, VaultError> {
    vault.renew_recovery_code(&user_id, &current, &record, Instant::now())
}

#[tauri::command]
pub fn vault_forget_device(
    vault: State<'_, VaultService>,
    user_id: String,
) -> Result<(), VaultError> {
    vault.forget_device(&user_id)
}

#[tauri::command]
pub fn vault_encrypt(
    vault: State<'_, VaultService>,
    user_id: String,
    variable_id: String,
    plaintext: String,
) -> Result<SealedValue, VaultError> {
    vault.encrypt(&user_id, &variable_id, &plaintext, Instant::now())
}

#[tauri::command]
pub fn vault_reveal(
    vault: State<'_, VaultService>,
    user_id: String,
    variable_id: String,
    sealed: SealedValue,
) -> Result<String, VaultError> {
    vault
        .reveal(&user_id, &variable_id, &sealed, Instant::now())
        .map(|plaintext| plaintext.to_string())
}
