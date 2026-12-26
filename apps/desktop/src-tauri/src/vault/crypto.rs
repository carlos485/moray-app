use argon2::{Algorithm, Argon2, Params, Version};
use base64::Engine as _;
use base64::engine::general_purpose::STANDARD as BASE64;
use chacha20poly1305::aead::{Aead, KeyInit, Payload};
use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use serde::{Deserialize, Serialize};
use zeroize::{Zeroize, ZeroizeOnDrop, Zeroizing};

use super::error::VaultError;
use super::recovery_code::{self, RECOVERY_CODE_LENGTH};

pub const MIN_MASTER_KEY_LENGTH: usize = 12;

const KEY_LENGTH: usize = 32;
const NONCE_LENGTH: usize = 24;
const SALT_LENGTH: usize = 16;
const ARGON2ID: &str = "argon2id";
const WRAP_CONTEXT: &[u8] = b"moray-vault-key:";
const RECOVERY_WRAP_CONTEXT: &[u8] = b"moray-vault-recovery:";
const KEY_CHECK_ID: &str = "vault-key-check";
const KEY_CHECK_TEXT: &str = "moray";

// Bounds for parameters read from the server, so a tampered record cannot make this
// computer allocate gigabytes or loop for minutes.
const MAX_MEMORY_KIB: u32 = 1024 * 1024;
const MAX_ITERATIONS: u32 = 10;
const MAX_PARALLELISM: u32 = 16;

/// The 256-bit key that encrypts protected values. Wiped from memory on drop.
#[derive(ZeroizeOnDrop)]
pub struct VaultKey([u8; KEY_LENGTH]);

impl VaultKey {
    fn random() -> Result<Self, VaultError> {
        let mut bytes = [0u8; KEY_LENGTH];
        fill_random(&mut bytes)?;
        Ok(Self(bytes))
    }

    pub fn from_bytes(bytes: &[u8]) -> Result<Self, VaultError> {
        let bytes: [u8; KEY_LENGTH] = bytes.try_into().map_err(|_| VaultError::CorruptData)?;
        Ok(Self(bytes))
    }

    pub fn as_bytes(&self) -> &[u8; KEY_LENGTH] {
        &self.0
    }

    pub fn to_base64(&self) -> Zeroizing<String> {
        Zeroizing::new(BASE64.encode(self.0))
    }

    pub fn from_base64(encoded: &str) -> Result<Self, VaultError> {
        let mut bytes = Zeroizing::new(
            BASE64
                .decode(encoded)
                .map_err(|_| VaultError::CorruptData)?,
        );
        let key = Self::from_bytes(&bytes);
        bytes.zeroize();
        key
    }
}

/// Argon2id cost. Production uses [`KdfCost::standard`]; tests pass a cheap one.
#[derive(Debug, Clone, Copy)]
pub struct KdfCost {
    pub memory_kib: u32,
    pub iterations: u32,
    pub parallelism: u32,
}

impl KdfCost {
    pub const fn standard() -> Self {
        Self {
            memory_kib: 64 * 1024,
            iterations: 3,
            parallelism: 1,
        }
    }
}

/// Argon2id parameters and salts, stored in `user_vault.kdf`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KdfParams {
    pub algorithm: String,
    pub memory_kib: u32,
    pub iterations: u32,
    pub parallelism: u32,
    pub salt: String,
    pub recovery_salt: String,
    /// A known text sealed with the vault key: tells whether a stored key still belongs to
    /// this record, e.g. after the vault was reset on another computer.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub key_check: Option<SealedValue>,
    /// Dates the UI shows; Rust only carries them across rewraps.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub created_at: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub master_key_changed_at: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub recovery_code_at: Option<String>,
}

/// What the server keeps: the vault key wrapped twice, never in the clear.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VaultRecord {
    pub kdf: KdfParams,
    pub wrapped_key: String,
    pub recovery_wrapped_key: String,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SealedValue {
    pub ciphertext: String,
    pub nonce: String,
}

pub struct CreatedVault {
    pub record: VaultRecord,
    pub key: VaultKey,
    pub recovery_code: Zeroizing<String>,
}

pub fn create_vault(
    user_id: &str,
    master_key: &str,
    cost: KdfCost,
) -> Result<CreatedVault, VaultError> {
    validate_master_key(master_key)?;
    let key = VaultKey::random()?;
    let recovery = NewRecoveryCode::random()?;

    let kdf = KdfParams {
        algorithm: ARGON2ID.to_owned(),
        memory_kib: cost.memory_kib,
        iterations: cost.iterations,
        parallelism: cost.parallelism,
        salt: random_salt()?,
        recovery_salt: random_salt()?,
        key_check: Some(seal_key_check(&key, user_id)?),
        created_at: None,
        master_key_changed_at: None,
        recovery_code_at: None,
    };
    let wrapped_key = wrap(
        &key,
        &*derive_kek(master_key, &kdf.salt, &kdf)?,
        WRAP_CONTEXT,
        user_id,
    )?;
    let recovery_wrapped_key = recovery.wrap(&key, user_id, &kdf)?;

    Ok(CreatedVault {
        record: VaultRecord {
            kdf,
            wrapped_key,
            recovery_wrapped_key,
        },
        key,
        recovery_code: recovery.code,
    })
}

/// Replaces the recovery code of `record`; the old one stops opening the vault.
pub fn renew_recovery_code(
    user_id: &str,
    key: &VaultKey,
    record: &VaultRecord,
) -> Result<(VaultRecord, Zeroizing<String>), VaultError> {
    check_params(&record.kdf)?;
    let recovery = NewRecoveryCode::random()?;
    let kdf = KdfParams {
        recovery_salt: random_salt()?,
        key_check: Some(seal_key_check(key, user_id)?),
        ..record.kdf.clone()
    };
    let recovery_wrapped_key = recovery.wrap(key, user_id, &kdf)?;
    let renewed = VaultRecord {
        kdf,
        wrapped_key: record.wrapped_key.clone(),
        recovery_wrapped_key,
    };
    Ok((renewed, recovery.code))
}

/// Fails with `WrongKey` unless `key` is known to be the one `record` wraps.
pub fn check_key(user_id: &str, key: &VaultKey, record: &VaultRecord) -> Result<(), VaultError> {
    let sealed = record.kdf.key_check.as_ref().ok_or(VaultError::WrongKey)?;
    decrypt_value(key, user_id, KEY_CHECK_ID, sealed)
        .map(|_| ())
        .map_err(|_| VaultError::WrongKey)
}

fn seal_key_check(key: &VaultKey, user_id: &str) -> Result<SealedValue, VaultError> {
    encrypt_value(key, user_id, KEY_CHECK_ID, KEY_CHECK_TEXT)
}

struct NewRecoveryCode {
    code: Zeroizing<String>,
}

impl NewRecoveryCode {
    fn random() -> Result<Self, VaultError> {
        let mut bytes = Zeroizing::new([0u8; RECOVERY_CODE_LENGTH]);
        fill_random(&mut *bytes)?;
        Ok(Self {
            code: Zeroizing::new(recovery_code::format_from_random(&bytes)),
        })
    }

    fn wrap(&self, key: &VaultKey, user_id: &str, kdf: &KdfParams) -> Result<String, VaultError> {
        let normalized =
            Zeroizing::new(recovery_code::normalize(&self.code).ok_or(VaultError::CorruptData)?);
        let kek = derive_kek(&normalized, &kdf.recovery_salt, kdf)?;
        wrap(key, &kek, RECOVERY_WRAP_CONTEXT, user_id)
    }
}

pub fn open_with_master_key(
    user_id: &str,
    master_key: &str,
    record: &VaultRecord,
) -> Result<VaultKey, VaultError> {
    check_params(&record.kdf)?;
    let kek = derive_kek(master_key, &record.kdf.salt, &record.kdf)?;
    unwrap(&record.wrapped_key, &kek, WRAP_CONTEXT, user_id)
}

pub fn open_with_recovery_code(
    user_id: &str,
    code: &str,
    record: &VaultRecord,
) -> Result<VaultKey, VaultError> {
    check_params(&record.kdf)?;
    let normalized_code = recovery_code::normalize(code).ok_or(VaultError::WrongKey)?;
    let kek = derive_kek(&normalized_code, &record.kdf.recovery_salt, &record.kdf)?;
    unwrap(
        &record.recovery_wrapped_key,
        &kek,
        RECOVERY_WRAP_CONTEXT,
        user_id,
    )
}

/// Wraps the same vault key under a new master key. The encrypted values and the
/// recovery copy stay untouched, so changing the master key never re-encrypts anything.
pub fn rewrap_for_new_master_key(
    user_id: &str,
    key: &VaultKey,
    new_master_key: &str,
    record: &VaultRecord,
    cost: KdfCost,
) -> Result<VaultRecord, VaultError> {
    validate_master_key(new_master_key)?;
    let kdf = KdfParams {
        memory_kib: cost.memory_kib,
        iterations: cost.iterations,
        parallelism: cost.parallelism,
        salt: random_salt()?,
        key_check: Some(seal_key_check(key, user_id)?),
        ..record.kdf.clone()
    };
    let kek = derive_kek(new_master_key, &kdf.salt, &kdf)?;
    Ok(VaultRecord {
        wrapped_key: wrap(key, &kek, WRAP_CONTEXT, user_id)?,
        recovery_wrapped_key: record.recovery_wrapped_key.clone(),
        kdf,
    })
}

pub fn encrypt_value(
    key: &VaultKey,
    user_id: &str,
    variable_id: &str,
    plaintext: &str,
) -> Result<SealedValue, VaultError> {
    let mut nonce = [0u8; NONCE_LENGTH];
    fill_random(&mut nonce)?;
    let ciphertext = cipher(key.as_bytes())?
        .encrypt(
            &XNonce::from(nonce),
            Payload {
                msg: plaintext.as_bytes(),
                aad: &value_aad(user_id, variable_id),
            },
        )
        .map_err(|_| VaultError::CorruptData)?;
    Ok(SealedValue {
        ciphertext: BASE64.encode(ciphertext),
        nonce: BASE64.encode(nonce),
    })
}

pub fn decrypt_value(
    key: &VaultKey,
    user_id: &str,
    variable_id: &str,
    sealed: &SealedValue,
) -> Result<Zeroizing<String>, VaultError> {
    let nonce = decode_nonce(&sealed.nonce)?;
    let ciphertext = BASE64
        .decode(&sealed.ciphertext)
        .map_err(|_| VaultError::CorruptData)?;
    let plaintext = Zeroizing::new(
        cipher(key.as_bytes())?
            .decrypt(
                &nonce,
                Payload {
                    msg: &ciphertext,
                    aad: &value_aad(user_id, variable_id),
                },
            )
            .map_err(|_| VaultError::CorruptData)?,
    );
    String::from_utf8(plaintext.to_vec())
        .map(Zeroizing::new)
        .map_err(|_| VaultError::CorruptData)
}

pub fn validate_master_key(master_key: &str) -> Result<(), VaultError> {
    if master_key.chars().count() < MIN_MASTER_KEY_LENGTH {
        return Err(VaultError::WeakMasterKey {
            min_length: MIN_MASTER_KEY_LENGTH,
        });
    }
    Ok(())
}

fn check_params(kdf: &KdfParams) -> Result<(), VaultError> {
    let within_bounds = kdf.algorithm == ARGON2ID
        && (1..=MAX_MEMORY_KIB).contains(&kdf.memory_kib)
        && (1..=MAX_ITERATIONS).contains(&kdf.iterations)
        && (1..=MAX_PARALLELISM).contains(&kdf.parallelism);
    if within_bounds {
        Ok(())
    } else {
        Err(VaultError::CorruptData)
    }
}

fn derive_kek(
    secret: &str,
    salt_base64: &str,
    kdf: &KdfParams,
) -> Result<Zeroizing<[u8; KEY_LENGTH]>, VaultError> {
    let salt = BASE64
        .decode(salt_base64)
        .map_err(|_| VaultError::CorruptData)?;
    let params = Params::new(
        kdf.memory_kib,
        kdf.iterations,
        kdf.parallelism,
        Some(KEY_LENGTH),
    )
    .map_err(|_| VaultError::CorruptData)?;
    let mut kek = Zeroizing::new([0u8; KEY_LENGTH]);
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
        .hash_password_into(secret.as_bytes(), &salt, &mut *kek)
        .map_err(|_| VaultError::CorruptData)?;
    Ok(kek)
}

fn wrap(
    key: &VaultKey,
    kek: &[u8; KEY_LENGTH],
    context: &[u8],
    user_id: &str,
) -> Result<String, VaultError> {
    let mut nonce = [0u8; NONCE_LENGTH];
    fill_random(&mut nonce)?;
    let ciphertext = cipher(kek)?
        .encrypt(
            &XNonce::from(nonce),
            Payload {
                msg: key.as_bytes(),
                aad: &[context, user_id.as_bytes()].concat(),
            },
        )
        .map_err(|_| VaultError::CorruptData)?;
    Ok(BASE64.encode([nonce.as_slice(), &ciphertext].concat()))
}

fn unwrap(
    wrapped_base64: &str,
    kek: &[u8; KEY_LENGTH],
    context: &[u8],
    user_id: &str,
) -> Result<VaultKey, VaultError> {
    let wrapped = BASE64
        .decode(wrapped_base64)
        .map_err(|_| VaultError::CorruptData)?;
    if wrapped.len() <= NONCE_LENGTH {
        return Err(VaultError::CorruptData);
    }
    let (nonce, ciphertext) = wrapped.split_at(NONCE_LENGTH);
    let nonce = XNonce::try_from(nonce).map_err(|_| VaultError::CorruptData)?;
    // A failed tag check means the KEK is wrong; the record's shape was validated above.
    let key_bytes = Zeroizing::new(
        cipher(kek)?
            .decrypt(
                &nonce,
                Payload {
                    msg: ciphertext,
                    aad: &[context, user_id.as_bytes()].concat(),
                },
            )
            .map_err(|_| VaultError::WrongKey)?,
    );
    VaultKey::from_bytes(&key_bytes)
}

fn value_aad(user_id: &str, variable_id: &str) -> Vec<u8> {
    [user_id.as_bytes(), &[0], variable_id.as_bytes()].concat()
}

fn cipher(key: &[u8; KEY_LENGTH]) -> Result<XChaCha20Poly1305, VaultError> {
    XChaCha20Poly1305::new_from_slice(key).map_err(|_| VaultError::CorruptData)
}

fn decode_nonce(nonce_base64: &str) -> Result<XNonce, VaultError> {
    let bytes = BASE64
        .decode(nonce_base64)
        .map_err(|_| VaultError::CorruptData)?;
    XNonce::try_from(bytes.as_slice()).map_err(|_| VaultError::CorruptData)
}

fn random_salt() -> Result<String, VaultError> {
    let mut salt = [0u8; SALT_LENGTH];
    fill_random(&mut salt)?;
    Ok(BASE64.encode(salt))
}

fn fill_random(buffer: &mut [u8]) -> Result<(), VaultError> {
    getrandom::fill(buffer).map_err(|error| VaultError::Storage {
        message: format!("the system random generator failed: {error}"),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const USER: &str = "user-1";
    const MASTER_KEY: &str = "correct horse battery";
    const CHEAP: KdfCost = KdfCost {
        memory_kib: 8,
        iterations: 1,
        parallelism: 1,
    };

    fn created() -> CreatedVault {
        create_vault(USER, MASTER_KEY, CHEAP).expect("vault is created")
    }

    #[test]
    fn should_reject_master_key_when_shorter_than_minimum() {
        let result = create_vault(USER, "too short", CHEAP);

        assert_eq!(
            result.err(),
            Some(VaultError::WeakMasterKey { min_length: 12 })
        );
    }

    #[test]
    fn should_open_vault_when_master_key_is_correct() {
        let vault = created();

        let key = open_with_master_key(USER, MASTER_KEY, &vault.record).expect("opens");

        assert_eq!(key.as_bytes(), vault.key.as_bytes());
    }

    #[test]
    fn should_fail_to_open_when_master_key_is_wrong() {
        let vault = created();

        let result = open_with_master_key(USER, "another long passphrase", &vault.record);

        assert_eq!(result.err(), Some(VaultError::WrongKey));
    }

    #[test]
    fn should_fail_to_open_when_record_belongs_to_another_user() {
        let vault = created();

        let result = open_with_master_key("user-2", MASTER_KEY, &vault.record);

        assert_eq!(result.err(), Some(VaultError::WrongKey));
    }

    #[test]
    fn should_open_with_recovery_code_regardless_of_formatting() {
        let vault = created();
        let sloppy = vault.recovery_code.to_lowercase().replace('-', " ");

        let key = open_with_recovery_code(USER, &sloppy, &vault.record).expect("opens");

        assert_eq!(key.as_bytes(), vault.key.as_bytes());
    }

    #[test]
    fn should_fail_to_open_when_recovery_code_is_wrong() {
        let vault = created();

        let result = open_with_recovery_code(USER, "0000-0000-0000-0000-0000-0000", &vault.record);

        assert_eq!(result.err(), Some(VaultError::WrongKey));
    }

    #[test]
    fn should_round_trip_a_value_when_encrypting_and_decrypting() {
        let vault = created();

        let sealed = encrypt_value(&vault.key, USER, "var-1", "s3cr3t-token").expect("encrypts");
        let plaintext = decrypt_value(&vault.key, USER, "var-1", &sealed).expect("decrypts");

        assert_eq!(plaintext.as_str(), "s3cr3t-token");
        assert!(!sealed.ciphertext.contains("s3cr3t"));
    }

    #[test]
    fn should_use_a_fresh_nonce_when_encrypting_the_same_value_twice() {
        let vault = created();

        let first = encrypt_value(&vault.key, USER, "var-1", "same").expect("encrypts");
        let second = encrypt_value(&vault.key, USER, "var-1", "same").expect("encrypts");

        assert_ne!(first.nonce, second.nonce);
        assert_ne!(first.ciphertext, second.ciphertext);
    }

    #[test]
    fn should_refuse_to_decrypt_when_value_is_moved_to_another_variable() {
        let vault = created();
        let sealed = encrypt_value(&vault.key, USER, "var-1", "token").expect("encrypts");

        let result = decrypt_value(&vault.key, USER, "var-2", &sealed);

        assert_eq!(result.err(), Some(VaultError::CorruptData));
    }

    #[test]
    fn should_refuse_to_decrypt_when_ciphertext_was_tampered() {
        let vault = created();
        let mut sealed = encrypt_value(&vault.key, USER, "var-1", "token").expect("encrypts");
        let mut bytes = BASE64.decode(&sealed.ciphertext).expect("base64");
        bytes[0] ^= 0xff;
        sealed.ciphertext = BASE64.encode(bytes);

        let result = decrypt_value(&vault.key, USER, "var-1", &sealed);

        assert_eq!(result.err(), Some(VaultError::CorruptData));
    }

    #[test]
    fn should_keep_values_readable_when_master_key_changes() {
        let vault = created();
        let sealed = encrypt_value(&vault.key, USER, "var-1", "token").expect("encrypts");

        let rewrapped = rewrap_for_new_master_key(
            USER,
            &vault.key,
            "a brand new passphrase",
            &vault.record,
            CHEAP,
        )
        .expect("rewraps");
        let key = open_with_master_key(USER, "a brand new passphrase", &rewrapped).expect("opens");

        assert_eq!(
            decrypt_value(&key, USER, "var-1", &sealed)
                .expect("decrypts")
                .as_str(),
            "token"
        );
        assert_eq!(
            open_with_master_key(USER, MASTER_KEY, &rewrapped).err(),
            Some(VaultError::WrongKey)
        );
    }

    #[test]
    fn should_keep_recovery_code_valid_when_master_key_changes() {
        let vault = created();

        let rewrapped = rewrap_for_new_master_key(
            USER,
            &vault.key,
            "a brand new passphrase",
            &vault.record,
            CHEAP,
        )
        .expect("rewraps");
        let key = open_with_recovery_code(USER, &vault.recovery_code, &rewrapped).expect("opens");

        assert_eq!(key.as_bytes(), vault.key.as_bytes());
    }

    #[test]
    fn should_reject_record_when_kdf_parameters_exceed_bounds() {
        let mut vault = created();
        vault.record.kdf.memory_kib = u32::MAX;

        let result = open_with_master_key(USER, MASTER_KEY, &vault.record);

        assert_eq!(result.err(), Some(VaultError::CorruptData));
    }
}
