//! Why a request never got a response, so the UI can say what to do about it.

use std::error::Error as StdError;
use std::io;

use super::types::NetworkCause;

/// Windows (`CERT_E_*`, `SEC_E_*`) codes for a certificate that cannot be trusted.
const CERTIFICATE_OS_ERRORS: [u32; 8] = [
    0x8009_0322, // SEC_E_WRONG_PRINCIPAL
    0x8009_0325, // SEC_E_UNTRUSTED_ROOT
    0x8009_0327, // SEC_E_CERT_UNKNOWN
    0x8009_0328, // SEC_E_CERT_EXPIRED
    0x800B_0101, // CERT_E_EXPIRED
    0x800B_0109, // CERT_E_UNTRUSTEDROOT
    0x800B_010A, // CERT_E_CHAINING
    0x800B_010F, // CERT_E_CN_NO_MATCH
];

pub fn network_cause(error: &(dyn StdError + 'static), dns_failed: bool) -> NetworkCause {
    if dns_failed {
        return NetworkCause::Dns;
    }
    std::iter::successors(Some(error), |&current| current.source())
        .find_map(cause_of)
        .unwrap_or(NetworkCause::Other)
}

fn cause_of(error: &(dyn StdError + 'static)) -> Option<NetworkCause> {
    if let Some(io_error) = error.downcast_ref::<io::Error>() {
        if io_error.kind() == io::ErrorKind::ConnectionRefused {
            return Some(NetworkCause::Refused);
        }
        let code = io_error.raw_os_error().map(|code| code as u32);
        if code.is_some_and(|code| CERTIFICATE_OS_ERRORS.contains(&code)) {
            return Some(NetworkCause::Certificate);
        }
    }
    // OpenSSL and the macOS keychain only tell it in words.
    error
        .to_string()
        .to_lowercase()
        .contains("certificate")
        .then_some(NetworkCause::Certificate)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_tell_apart_why_there_was_no_response() {
        let refused = io::Error::from(io::ErrorKind::ConnectionRefused);
        let untrusted = io::Error::from_raw_os_error(0x800B_0109_u32 as i32);
        let worded = io::Error::other("certificate verify failed");
        let reset = io::Error::from(io::ErrorKind::ConnectionReset);

        assert_eq!(network_cause(&refused, false), NetworkCause::Refused);
        assert_eq!(network_cause(&untrusted, false), NetworkCause::Certificate);
        assert_eq!(network_cause(&worded, false), NetworkCause::Certificate);
        assert_eq!(network_cause(&reset, false), NetworkCause::Other);
        assert_eq!(network_cause(&refused, true), NetworkCause::Dns);
    }
}
