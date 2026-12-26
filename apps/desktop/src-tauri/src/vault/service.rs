use std::sync::{Mutex, MutexGuard, PoisonError};
use std::time::Instant;

use serde::{Deserialize, Serialize};
use zeroize::Zeroizing;

use super::crypto::{self, KdfCost, SealedValue, VaultKey, VaultRecord};
use super::error::VaultError;
use super::session::UnlockSession;

/// Where this computer keeps the vault key between launches (the system keychain).
pub trait KeyStorage: Send + Sync {
    fn load(&self, name: &str) -> Result<Option<String>, VaultError>;
    fn save(&self, name: &str, value: &str) -> Result<(), VaultError>;
    fn remove(&self, name: &str) -> Result<(), VaultError>;
}

/// Windows Hello / Touch ID. Verification may block until the user answers the prompt.
pub trait BiometricVerifier: Send + Sync {
    fn is_available(&self) -> bool;
    fn verify(&self, reason: &str) -> Result<(), VaultError>;
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultStatus {
    /// The vault key is stored on this computer, so requests can use protected values.
    pub device_open: bool,
    /// An unlock session is running: values can be revealed and edited.
    pub unlocked: bool,
    pub seconds_left: u64,
    pub biometric_available: bool,
    pub biometric_enabled: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatedVaultOutput {
    pub record: VaultRecord,
    /// Shown once; the vault keeps no copy of it.
    pub recovery_code: String,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Credential {
    MasterKey {
        value: String,
    },
    RecoveryCode {
        value: String,
    },
    /// Windows Hello, for the key this computer already has.
    Biometric {
        reason: String,
    },
}

struct OpenVault {
    user_id: String,
    key: VaultKey,
}

#[derive(Default)]
struct State {
    open: Option<OpenVault>,
    session: UnlockSession,
    keep_on_system_lock: bool,
}

pub struct VaultService {
    storage: Box<dyn KeyStorage>,
    biometric: Box<dyn BiometricVerifier>,
    cost: KdfCost,
    state: Mutex<State>,
}

impl VaultService {
    pub fn new(
        storage: Box<dyn KeyStorage>,
        biometric: Box<dyn BiometricVerifier>,
        cost: KdfCost,
    ) -> Self {
        Self {
            storage,
            biometric,
            cost,
            state: Mutex::new(State::default()),
        }
    }

    pub fn status(&self, user_id: &str, now: Instant) -> Result<VaultStatus, VaultError> {
        let device_open = self.ensure_loaded(user_id)?;
        let state = self.lock_state();
        Ok(VaultStatus {
            device_open,
            unlocked: device_open && state.session.is_active(now),
            seconds_left: if device_open {
                state.session.seconds_left(now)
            } else {
                0
            },
            biometric_available: self.biometric.is_available(),
            biometric_enabled: self.storage.load(&biometric_name(user_id))?.is_some(),
        })
    }

    pub fn create(
        &self,
        user_id: &str,
        master_key: &str,
        now: Instant,
    ) -> Result<CreatedVaultOutput, VaultError> {
        let created = crypto::create_vault(user_id, master_key, self.cost)?;
        self.remember_and_unlock(user_id, created.key, now)?;
        Ok(CreatedVaultOutput {
            record: created.record,
            recovery_code: created.recovery_code.to_string(),
        })
    }

    /// Verifies the credential against the record, stores the key on this computer and
    /// starts an unlock session. Used for first open on a new computer and for later unlocks.
    pub fn open(
        &self,
        user_id: &str,
        credential: &Credential,
        record: &VaultRecord,
        now: Instant,
    ) -> Result<(), VaultError> {
        let key = self.key_for(user_id, credential, record)?;
        self.remember_and_unlock(user_id, key, now)
    }

    pub fn unlock_with_biometric(
        &self,
        user_id: &str,
        reason: &str,
        now: Instant,
    ) -> Result<(), VaultError> {
        self.verify_biometric(user_id, reason)?;
        self.lock_state().session.start(now);
        Ok(())
    }

    pub fn enable_biometric(
        &self,
        user_id: &str,
        reason: &str,
        now: Instant,
    ) -> Result<(), VaultError> {
        self.require_session(user_id, now)?;
        self.biometric.verify(reason)?;
        self.storage.save(&biometric_name(user_id), "1")
    }

    pub fn disable_biometric(&self, user_id: &str) -> Result<(), VaultError> {
        self.storage.remove(&biometric_name(user_id))
    }

    pub fn lock(&self) {
        self.lock_state().session.end();
    }

    /// The user may choose to keep the session while the computer is locked or asleep.
    pub fn set_lock_with_system(&self, enabled: bool) {
        self.lock_state().keep_on_system_lock = !enabled;
    }

    /// Windows locked, signed out or is suspending.
    pub fn lock_for_system(&self) {
        let mut state = self.lock_state();
        if !state.keep_on_system_lock {
            state.session.end();
        }
    }

    pub fn set_session_minutes(&self, minutes: u64) {
        self.lock_state().session.set_minutes(minutes);
    }

    /// Re-wraps the vault key under a new master key. Accepts the current master key, the
    /// recovery code (the "forgot my key" flow) or Windows Hello.
    pub fn change_master_key(
        &self,
        user_id: &str,
        current: &Credential,
        new_master_key: &str,
        record: &VaultRecord,
        now: Instant,
    ) -> Result<VaultRecord, VaultError> {
        crypto::validate_master_key(new_master_key)?;
        let key = self.key_for(user_id, current, record)?;
        let rewrapped =
            crypto::rewrap_for_new_master_key(user_id, &key, new_master_key, record, self.cost)?;
        self.remember_and_unlock(user_id, key, now)?;
        Ok(rewrapped)
    }

    /// Gives the vault a new recovery code. Always asks who the user is, even while unlocked.
    pub fn renew_recovery_code(
        &self,
        user_id: &str,
        current: &Credential,
        record: &VaultRecord,
        now: Instant,
    ) -> Result<CreatedVaultOutput, VaultError> {
        let key = self.key_for(user_id, current, record)?;
        let (renewed, recovery_code) = crypto::renew_recovery_code(user_id, &key, record)?;
        self.remember_and_unlock(user_id, key, now)?;
        Ok(CreatedVaultOutput {
            record: renewed,
            recovery_code: recovery_code.to_string(),
        })
    }

    /// Removes the vault key and the biometric flag from this computer. Used on sign out
    /// and when the vault is reset.
    pub fn forget_device(&self, user_id: &str) -> Result<(), VaultError> {
        let mut state = self.lock_state();
        state.open = None;
        state.session.end();
        drop(state);
        self.storage.remove(&key_name(user_id))?;
        self.storage.remove(&biometric_name(user_id))
    }

    pub fn encrypt(
        &self,
        user_id: &str,
        variable_id: &str,
        plaintext: &str,
        now: Instant,
    ) -> Result<SealedValue, VaultError> {
        self.require_session(user_id, now)?;
        self.with_key(user_id, |key| {
            crypto::encrypt_value(key, user_id, variable_id, plaintext)
        })
    }

    pub fn reveal(
        &self,
        user_id: &str,
        variable_id: &str,
        sealed: &SealedValue,
        now: Instant,
    ) -> Result<Zeroizing<String>, VaultError> {
        self.require_session(user_id, now)?;
        self.with_key(user_id, |key| {
            crypto::decrypt_value(key, user_id, variable_id, sealed)
        })
    }

    /// Decrypts a value to send a request. Needs the vault key on this computer but not
    /// an unlock session: the plaintext never reaches the UI.
    pub fn decrypt_for_sending(
        &self,
        user_id: &str,
        variable_id: &str,
        sealed: &SealedValue,
    ) -> Result<Zeroizing<String>, VaultError> {
        if !self.ensure_loaded(user_id)? {
            return Err(VaultError::NotOpen);
        }
        self.with_key(user_id, |key| {
            crypto::decrypt_value(key, user_id, variable_id, sealed)
        })
    }

    fn key_for(
        &self,
        user_id: &str,
        credential: &Credential,
        record: &VaultRecord,
    ) -> Result<VaultKey, VaultError> {
        match credential {
            Credential::MasterKey { value } => crypto::open_with_master_key(user_id, value, record),
            Credential::RecoveryCode { value } => {
                crypto::open_with_recovery_code(user_id, value, record)
            }
            Credential::Biometric { reason } => {
                self.verify_biometric(user_id, reason)?;
                self.with_key(user_id, |key| {
                    crypto::check_key(user_id, key, record)?;
                    VaultKey::from_bytes(key.as_bytes())
                })
            }
        }
    }

    fn verify_biometric(&self, user_id: &str, reason: &str) -> Result<(), VaultError> {
        if !self.ensure_loaded(user_id)? {
            return Err(VaultError::NotOpen);
        }
        if self.storage.load(&biometric_name(user_id))?.is_none() {
            return Err(VaultError::BiometricUnavailable);
        }
        self.biometric.verify(reason)
    }

    fn with_key<T>(
        &self,
        user_id: &str,
        action: impl FnOnce(&VaultKey) -> Result<T, VaultError>,
    ) -> Result<T, VaultError> {
        let state = self.lock_state();
        match &state.open {
            Some(open) if open.user_id == user_id => action(&open.key),
            _ => Err(VaultError::NotOpen),
        }
    }

    fn require_session(&self, user_id: &str, now: Instant) -> Result<(), VaultError> {
        if !self.ensure_loaded(user_id)? {
            return Err(VaultError::NotOpen);
        }
        if self.lock_state().session.is_active(now) {
            Ok(())
        } else {
            Err(VaultError::Locked)
        }
    }

    fn remember_and_unlock(
        &self,
        user_id: &str,
        key: VaultKey,
        now: Instant,
    ) -> Result<(), VaultError> {
        self.storage.save(&key_name(user_id), &key.to_base64())?;
        let mut state = self.lock_state();
        state.open = Some(OpenVault {
            user_id: user_id.to_owned(),
            key,
        });
        state.session.start(now);
        Ok(())
    }

    /// Loads the key from storage into memory when it is not cached for this user.
    /// Returns whether a vault key exists on this computer.
    fn ensure_loaded(&self, user_id: &str) -> Result<bool, VaultError> {
        let mut state = self.lock_state();
        if state
            .open
            .as_ref()
            .is_some_and(|open| open.user_id == user_id)
        {
            return Ok(true);
        }
        state.open = None;
        state.session.end();
        let Some(stored) = self.storage.load(&key_name(user_id))? else {
            return Ok(false);
        };
        let stored = Zeroizing::new(stored);
        state.open = Some(OpenVault {
            user_id: user_id.to_owned(),
            key: VaultKey::from_base64(&stored)?,
        });
        Ok(true)
    }

    fn lock_state(&self) -> MutexGuard<'_, State> {
        self.state.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

fn key_name(user_id: &str) -> String {
    format!("vault-key:{user_id}")
}

fn biometric_name(user_id: &str) -> String {
    format!("vault-biometric:{user_id}")
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;
    use std::sync::Arc;
    use std::time::Duration;

    use super::*;

    const USER: &str = "user-1";
    const MASTER_KEY: &str = "correct horse battery";
    const CHEAP: KdfCost = KdfCost {
        memory_kib: 8,
        iterations: 1,
        parallelism: 1,
    };

    #[derive(Default, Clone)]
    struct MemoryStorage(Arc<Mutex<HashMap<String, String>>>);

    impl KeyStorage for MemoryStorage {
        fn load(&self, name: &str) -> Result<Option<String>, VaultError> {
            Ok(self.0.lock().unwrap().get(name).cloned())
        }
        fn save(&self, name: &str, value: &str) -> Result<(), VaultError> {
            self.0
                .lock()
                .unwrap()
                .insert(name.to_owned(), value.to_owned());
            Ok(())
        }
        fn remove(&self, name: &str) -> Result<(), VaultError> {
            self.0.lock().unwrap().remove(name);
            Ok(())
        }
    }

    struct FakeBiometric {
        available: bool,
        approves: bool,
    }

    impl BiometricVerifier for FakeBiometric {
        fn is_available(&self) -> bool {
            self.available
        }
        fn verify(&self, _reason: &str) -> Result<(), VaultError> {
            if self.approves {
                Ok(())
            } else {
                Err(VaultError::BiometricDenied)
            }
        }
    }

    fn service_with(storage: &MemoryStorage, approves: bool) -> VaultService {
        VaultService::new(
            Box::new(storage.clone()),
            Box::new(FakeBiometric {
                available: true,
                approves,
            }),
            CHEAP,
        )
    }

    fn new_service() -> (VaultService, MemoryStorage) {
        let storage = MemoryStorage::default();
        (service_with(&storage, true), storage)
    }

    fn master() -> Credential {
        Credential::MasterKey {
            value: MASTER_KEY.to_owned(),
        }
    }

    #[test]
    fn should_start_an_unlock_session_when_the_vault_is_created() {
        let (service, _) = new_service();
        let now = Instant::now();

        service.create(USER, MASTER_KEY, now).expect("creates");

        let status = service.status(USER, now).expect("status");
        assert!(status.device_open && status.unlocked);
    }

    #[test]
    fn should_require_unlock_when_session_expired() {
        let (service, _) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");

        let later = now + Duration::from_secs(301);
        let result = service.encrypt(USER, "var-1", "token", later);

        assert_eq!(result.err(), Some(VaultError::Locked));
    }

    #[test]
    fn should_allow_decrypting_for_sending_when_session_expired() {
        let (service, _) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");
        let sealed = service
            .encrypt(USER, "var-1", "token", now)
            .expect("encrypts");
        service.lock();

        let plaintext = service
            .decrypt_for_sending(USER, "var-1", &sealed)
            .expect("decrypts");

        assert_eq!(plaintext.as_str(), "token");
    }

    #[test]
    fn should_refuse_to_reveal_when_locked() {
        let (service, _) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");
        let sealed = service
            .encrypt(USER, "var-1", "token", now)
            .expect("encrypts");
        service.lock();

        let result = service.reveal(USER, "var-1", &sealed, now);

        assert_eq!(result.err(), Some(VaultError::Locked));
    }

    #[test]
    fn should_report_not_open_when_this_computer_has_no_vault_key() {
        let (service, _) = new_service();
        let sealed = SealedValue {
            ciphertext: String::new(),
            nonce: String::new(),
        };

        let result = service.decrypt_for_sending(USER, "var-1", &sealed);

        assert_eq!(result.err(), Some(VaultError::NotOpen));
    }

    #[test]
    fn should_open_on_a_second_computer_with_the_master_key_and_read_the_same_values() {
        let (first, _) = new_service();
        let now = Instant::now();
        let created = first.create(USER, MASTER_KEY, now).expect("creates");
        let sealed = first
            .encrypt(USER, "var-1", "token", now)
            .expect("encrypts");
        let (second, _) = new_service();

        second
            .open(USER, &master(), &created.record, now)
            .expect("opens");

        let plaintext = second.reveal(USER, "var-1", &sealed, now).expect("reveals");
        assert_eq!(plaintext.as_str(), "token");
    }

    #[test]
    fn should_keep_the_vault_open_across_launches_when_the_key_is_stored() {
        let (service, storage) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");
        let sealed = service
            .encrypt(USER, "var-1", "token", now)
            .expect("encrypts");

        let relaunched = service_with(&storage, true);

        let plaintext = relaunched
            .decrypt_for_sending(USER, "var-1", &sealed)
            .expect("decrypts");
        assert_eq!(plaintext.as_str(), "token");
        assert!(!relaunched.status(USER, now).expect("status").unlocked);
    }

    #[test]
    fn should_unlock_with_biometric_when_enabled_and_approved() {
        let (service, _) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");
        service
            .enable_biometric(USER, "enable", now)
            .expect("enables");
        service.lock();

        service
            .unlock_with_biometric(USER, "unlock", now)
            .expect("unlocks");

        assert!(service.status(USER, now).expect("status").unlocked);
    }

    #[test]
    fn should_stay_locked_when_biometric_is_denied() {
        let storage = MemoryStorage::default();
        let creator = service_with(&storage, true);
        let now = Instant::now();
        creator.create(USER, MASTER_KEY, now).expect("creates");
        creator
            .enable_biometric(USER, "enable", now)
            .expect("enables");
        let denying = service_with(&storage, false);

        let result = denying.unlock_with_biometric(USER, "unlock", now);

        assert_eq!(result.err(), Some(VaultError::BiometricDenied));
        assert!(!denying.status(USER, now).expect("status").unlocked);
    }

    #[test]
    fn should_not_unlock_with_biometric_when_it_was_never_enabled() {
        let (service, _) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");
        service.lock();

        let result = service.unlock_with_biometric(USER, "unlock", now);

        assert_eq!(result.err(), Some(VaultError::BiometricUnavailable));
    }

    #[test]
    fn should_not_enable_biometric_without_an_unlock_session() {
        let (service, _) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");
        service.lock();

        let result = service.enable_biometric(USER, "enable", now);

        assert_eq!(result.err(), Some(VaultError::Locked));
    }

    #[test]
    fn should_open_with_the_new_master_key_when_changed_with_the_current_one() {
        let (service, _) = new_service();
        let now = Instant::now();
        let created = service.create(USER, MASTER_KEY, now).expect("creates");

        let record = service
            .change_master_key(
                USER,
                &master(),
                "a brand new passphrase",
                &created.record,
                now,
            )
            .expect("changes");

        let (other, _) = new_service();
        let new_credential = Credential::MasterKey {
            value: "a brand new passphrase".to_owned(),
        };
        assert!(other.open(USER, &new_credential, &record, now).is_ok());
        assert_eq!(
            other.open(USER, &master(), &record, now).err(),
            Some(VaultError::WrongKey)
        );
    }

    #[test]
    fn should_define_a_new_master_key_when_using_the_recovery_code() {
        let (service, _) = new_service();
        let now = Instant::now();
        let created = service.create(USER, MASTER_KEY, now).expect("creates");
        let recovery = Credential::RecoveryCode {
            value: created.recovery_code.clone(),
        };

        let record = service
            .change_master_key(
                USER,
                &recovery,
                "a brand new passphrase",
                &created.record,
                now,
            )
            .expect("changes");

        let (other, _) = new_service();
        let new_credential = Credential::MasterKey {
            value: "a brand new passphrase".to_owned(),
        };
        assert!(other.open(USER, &new_credential, &record, now).is_ok());
    }

    #[test]
    fn should_reject_a_weak_new_master_key_when_changing_it() {
        let (service, _) = new_service();
        let now = Instant::now();
        let created = service.create(USER, MASTER_KEY, now).expect("creates");

        let result = service.change_master_key(USER, &master(), "short", &created.record, now);

        assert_eq!(
            result.err(),
            Some(VaultError::WeakMasterKey { min_length: 12 })
        );
    }

    #[test]
    fn should_remove_the_key_from_this_computer_when_forgetting_the_device() {
        let (service, storage) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");
        service
            .enable_biometric(USER, "enable", now)
            .expect("enables");

        service.forget_device(USER).expect("forgets");

        assert!(storage.0.lock().unwrap().is_empty());
        let status = service.status(USER, now).expect("status");
        assert!(!status.device_open && !status.biometric_enabled);
    }

    #[test]
    fn should_not_expose_the_key_of_another_user_when_user_changes() {
        let (service, _) = new_service();
        let now = Instant::now();
        service.create(USER, MASTER_KEY, now).expect("creates");
        let sealed = service
            .encrypt(USER, "var-1", "token", now)
            .expect("encrypts");

        let result = service.decrypt_for_sending("user-2", "var-1", &sealed);

        assert_eq!(result.err(), Some(VaultError::NotOpen));
    }

    const NEW_KEY: &str = "a brand new passphrase";

    fn hello() -> Credential {
        Credential::Biometric {
            reason: "verify".to_owned(),
        }
    }

    fn with_hello(now: Instant) -> (VaultService, MemoryStorage, CreatedVaultOutput) {
        let (service, storage) = new_service();
        let created = service.create(USER, MASTER_KEY, now).expect("creates");
        service
            .enable_biometric(USER, "enable", now)
            .expect("enables");
        (service, storage, created)
    }

    #[test]
    fn should_change_the_master_key_after_verifying_with_biometric() {
        let now = Instant::now();
        let (service, _, created) = with_hello(now);

        let record = service
            .change_master_key(USER, &hello(), NEW_KEY, &created.record, now)
            .expect("changes");

        let (other, _) = new_service();
        let credential = Credential::MasterKey {
            value: NEW_KEY.to_owned(),
        };
        assert!(other.open(USER, &credential, &record, now).is_ok());
    }

    #[test]
    fn should_not_change_the_master_key_when_biometric_is_denied() {
        let now = Instant::now();
        let (_, storage, created) = with_hello(now);
        let denying = service_with(&storage, false);

        let result = denying.change_master_key(USER, &hello(), NEW_KEY, &created.record, now);

        assert_eq!(result.err(), Some(VaultError::BiometricDenied));
    }

    #[test]
    fn should_not_overwrite_a_vault_reset_on_another_computer() {
        let now = Instant::now();
        let (stale, _, _) = with_hello(now);
        let (other, _) = new_service();
        let recreated = other.create(USER, MASTER_KEY, now).expect("creates");

        let result = stale.change_master_key(USER, &hello(), NEW_KEY, &recreated.record, now);

        assert_eq!(result.err(), Some(VaultError::WrongKey));
    }

    #[test]
    fn should_replace_the_recovery_code_and_keep_the_master_key() {
        let now = Instant::now();
        let (service, _) = new_service();
        let created = service.create(USER, MASTER_KEY, now).expect("creates");

        let renewed = service
            .renew_recovery_code(USER, &master(), &created.record, now)
            .expect("renews");

        let (other, _) = new_service();
        let code = |value: &str| Credential::RecoveryCode {
            value: value.to_owned(),
        };
        let old = other.open(USER, &code(&created.recovery_code), &renewed.record, now);
        assert_eq!(old.err(), Some(VaultError::WrongKey));
        let new = other.open(USER, &code(&renewed.recovery_code), &renewed.record, now);
        assert!(new.is_ok());
        assert!(other.open(USER, &master(), &renewed.record, now).is_ok());
    }

    #[test]
    fn should_end_the_session_when_the_system_locks_unless_the_user_turned_that_off() {
        let now = Instant::now();
        let (service, _) = new_service();
        service.create(USER, MASTER_KEY, now).expect("creates");

        service.set_lock_with_system(false);
        service.lock_for_system();
        assert!(service.status(USER, now).expect("status").unlocked);

        service.set_lock_with_system(true);
        service.lock_for_system();
        assert!(!service.status(USER, now).expect("status").unlocked);
    }
}
