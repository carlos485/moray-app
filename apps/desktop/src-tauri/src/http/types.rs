use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Deserialize, Serialize)]
pub struct Header {
    pub name: String,
    pub value: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum FieldKind {
    Text,
    File,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FormField {
    pub name: String,
    pub kind: FieldKind,
    pub value: String,
    pub file_path: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum RequestBody {
    None,
    Raw { content: String },
    Form { fields: Vec<FormField> },
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SendRequest {
    pub method: String,
    pub url: String,
    pub headers: Vec<Header>,
    pub body: RequestBody,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SendOptions {
    /// Total timeout; zero disables it.
    pub timeout_ms: u64,
    pub follow_redirects: bool,
    pub ignore_ssl_errors: bool,
    /// Stops at a redirect to another host: trust given to one must not reach the next.
    #[serde(default)]
    pub keep_to_first_host: bool,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SendResponse {
    pub status: u16,
    pub status_text: String,
    pub headers: Vec<Header>,
    /// `None` when the body is binary; the UI then shows only type and size.
    pub body_text: Option<String>,
    /// The bytes of a binary body; they stay in Rust.
    #[serde(skip)]
    pub binary_body: Option<Vec<u8>>,
    pub size: u64,
    pub time_ms: u64,
    pub phases: Vec<PhaseTiming>,
    pub http_version: String,
    /// Address and port the response came from.
    pub server_address: Option<String>,
    pub redirects: Vec<Redirect>,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Phase {
    Dns,
    /// TCP and, over HTTPS, the TLS handshake.
    Connect,
    Wait,
    Download,
}

#[derive(Debug, Clone, Copy, Serialize)]
pub struct PhaseTiming {
    pub phase: Phase,
    pub ms: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct Redirect {
    pub status: u16,
    pub from: String,
    pub to: String,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum NetworkCause {
    Dns,
    Refused,
    Certificate,
    Other,
}

#[derive(Debug, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum HttpError {
    InvalidRequest {
        message: String,
    },
    FileUnavailable {
        path: String,
    },
    Timeout,
    Cancelled,
    Network {
        cause: NetworkCause,
        message: String,
    },
    /// The vault key is not on this computer yet: the master key must be entered once.
    VaultNotOpen,
    /// A protected variable has no value on this computer.
    ProtectedValueMissing {
        variable_id: String,
    },
    /// A protected value could not be decrypted (corrupt or tampered).
    ProtectedValueUnreadable {
        variable_id: String,
    },
}
