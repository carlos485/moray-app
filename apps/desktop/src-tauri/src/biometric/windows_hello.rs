use windows::Foundation::IAsyncOperation;
use windows::Security::Credentials::UI::{
    UserConsentVerificationResult, UserConsentVerifier, UserConsentVerifierAvailability,
};
use windows::Win32::System::WinRT::IUserConsentVerifierInterop;
use windows::Win32::UI::WindowsAndMessaging::GetForegroundWindow;
use windows::core::{HSTRING, factory};

use crate::vault::VaultError;

pub fn is_available() -> bool {
    UserConsentVerifier::CheckAvailabilityAsync()
        .and_then(|operation| operation.join())
        .is_ok_and(|availability| availability == UserConsentVerifierAvailability::Available)
}

pub fn verify(reason: &str) -> Result<(), VaultError> {
    // The interop call anchors the prompt to our window; the plain API can open it behind.
    let interop = factory::<UserConsentVerifier, IUserConsentVerifierInterop>()
        .map_err(|_| VaultError::BiometricUnavailable)?;
    let window = unsafe { GetForegroundWindow() };
    let operation: IAsyncOperation<UserConsentVerificationResult> =
        unsafe { interop.RequestVerificationForWindowAsync(window, &HSTRING::from(reason)) }
            .map_err(|_| VaultError::BiometricUnavailable)?;
    let result = operation.join().map_err(|_| VaultError::BiometricDenied)?;
    match result {
        UserConsentVerificationResult::Verified => Ok(()),
        UserConsentVerificationResult::DeviceNotPresent
        | UserConsentVerificationResult::NotConfiguredForUser
        | UserConsentVerificationResult::DisabledByPolicy => Err(VaultError::BiometricUnavailable),
        _ => Err(VaultError::BiometricDenied),
    }
}
