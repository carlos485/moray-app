#[cfg(windows)]
mod windows_hello;

use crate::vault::{BiometricVerifier, VaultError};

/// Windows Hello on Windows. Touch ID needs LocalAuthentication bindings that cannot be
/// built or tested from this machine, so macOS and Linux report biometrics as unavailable
/// and the vault falls back to the master key.
pub struct SystemBiometric;

#[cfg(windows)]
impl BiometricVerifier for SystemBiometric {
    fn is_available(&self) -> bool {
        windows_hello::is_available()
    }

    fn verify(&self, reason: &str) -> Result<(), VaultError> {
        windows_hello::verify(reason)
    }
}

#[cfg(not(windows))]
impl BiometricVerifier for SystemBiometric {
    fn is_available(&self) -> bool {
        false
    }

    fn verify(&self, _reason: &str) -> Result<(), VaultError> {
        Err(VaultError::BiometricUnavailable)
    }
}
