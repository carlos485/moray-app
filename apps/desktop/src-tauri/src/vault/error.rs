use serde::Serialize;

/// Failures surfaced to the UI. Messages never carry key material or plaintext values.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum VaultError {
    /// The master key is shorter than `min_length`.
    WeakMasterKey {
        min_length: usize,
    },
    /// The master key or recovery code does not open the vault.
    WrongKey,
    /// The vault record or encrypted value is malformed or was tampered with.
    CorruptData,
    /// The vault key is not stored on this computer yet.
    NotOpen,
    /// There is no active unlock session.
    Locked,
    BiometricUnavailable,
    BiometricDenied,
    Storage {
        message: String,
    },
}
