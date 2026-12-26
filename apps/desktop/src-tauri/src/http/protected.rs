use std::collections::{BTreeSet, HashMap};

use base64::Engine as _;
use base64::engine::general_purpose::STANDARD as BASE64;
use serde::Deserialize;
use zeroize::Zeroizing;

use super::types::{FormField, Header, HttpError, RequestBody, SendRequest, SendResponse};
use crate::vault::{SealedValue, VaultError, VaultService};

pub const MASK: &str = "••••";

const MARKER_OPEN: char = '⟦';
const MARKER_CLOSE: char = '⟧';
const PROTECTED_PREFIX: &str = "protected:";
/// Suffix of a marker inside a form-encoded part: the value is percent-encoded when substituted.
const URL_ENCODED_SUFFIX: &str = "#url";
/// Wraps a template that the UI could not encode itself because it contains protected
/// markers (Basic auth): the base64 of `user:password` is computed here after substitution.
const BASE64_PREFIX: &str = "base64:";

/// The encrypted values the request may use, as stored locally. Ciphertext is not secret.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProtectedPayload {
    pub user_id: String,
    pub values: Vec<ProtectedValue>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProtectedValue {
    pub variable_id: String,
    pub ciphertext: String,
    pub nonce: String,
}

/// Plaintext of the protected variables a request uses. Wiped when dropped.
#[derive(Default)]
pub struct Secrets {
    values: HashMap<String, Zeroizing<String>>,
}

impl Secrets {
    pub fn is_empty(&self) -> bool {
        self.values.is_empty()
    }

    /// Replaces every occurrence of a secret in text the server sent back, in the plain,
    /// JSON-escaped and URL-encoded spellings a server may echo it in.
    pub fn mask(&self, text: &str) -> String {
        let mut spellings: Vec<String> = self
            .values
            .values()
            .filter(|secret| !secret.is_empty())
            .flat_map(|secret| {
                [
                    secret.to_string(),
                    json_escaped(secret),
                    percent_encoded(secret),
                ]
            })
            .collect();
        // Longest first so a secret that contains another one is masked as a whole.
        spellings.sort_by_key(|spelling| std::cmp::Reverse(spelling.len()));
        spellings.dedup();
        spellings.iter().fold(text.to_owned(), |masked, spelling| {
            masked.replace(spelling.as_str(), MASK)
        })
    }

    pub fn mask_response(&self, mut response: SendResponse) -> SendResponse {
        if self.is_empty() {
            return response;
        }
        response.headers = response
            .headers
            .into_iter()
            .map(|header| Header {
                value: self.mask(&header.value),
                ..header
            })
            .collect();
        response.body_text = response.body_text.map(|body| self.mask(&body));
        for redirect in &mut response.redirects {
            redirect.from = self.mask(&redirect.from);
            redirect.to = self.mask(&redirect.to);
        }
        response
    }

    pub fn mask_error(&self, error: HttpError) -> HttpError {
        match error {
            HttpError::Network { cause, message } => HttpError::Network {
                cause,
                message: self.mask(&message),
            },
            HttpError::InvalidRequest { message } => HttpError::InvalidRequest {
                message: self.mask(&message),
            },
            other => other,
        }
    }
}

/// Decrypts the protected variables the request refers to and substitutes them.
pub fn prepare(
    request: SendRequest,
    payload: Option<&ProtectedPayload>,
    vault: &VaultService,
) -> Result<(SendRequest, Secrets), HttpError> {
    let ids = referenced_ids(&request);
    if ids.is_empty() {
        return Ok((request, Secrets::default()));
    }
    let payload = payload.ok_or_else(|| HttpError::ProtectedValueMissing {
        variable_id: ids.first().cloned().unwrap_or_default(),
    })?;
    let secrets = decrypt_all(&ids, payload, vault)?;
    let substituted = substitute_request(request, &secrets)?;
    Ok((substituted, secrets))
}

fn decrypt_all(
    ids: &BTreeSet<String>,
    payload: &ProtectedPayload,
    vault: &VaultService,
) -> Result<Secrets, HttpError> {
    let mut secrets = Secrets::default();
    for id in ids {
        let value = payload
            .values
            .iter()
            .find(|candidate| &candidate.variable_id == id)
            .ok_or_else(|| HttpError::ProtectedValueMissing {
                variable_id: id.clone(),
            })?;
        let sealed = SealedValue {
            ciphertext: value.ciphertext.clone(),
            nonce: value.nonce.clone(),
        };
        let plaintext = vault
            .decrypt_for_sending(&payload.user_id, id, &sealed)
            .map_err(|error| match error {
                VaultError::NotOpen => HttpError::VaultNotOpen,
                _ => HttpError::ProtectedValueUnreadable {
                    variable_id: id.clone(),
                },
            })?;
        secrets.values.insert(id.clone(), plaintext);
    }
    Ok(secrets)
}

fn referenced_ids(request: &SendRequest) -> BTreeSet<String> {
    let mut ids = BTreeSet::new();
    each_template(request, |template| collect_ids(template, &mut ids));
    ids
}

fn each_template(request: &SendRequest, mut visit: impl FnMut(&str)) {
    visit(&request.url);
    request
        .headers
        .iter()
        .for_each(|header| visit(&header.value));
    match &request.body {
        RequestBody::None => {}
        RequestBody::Raw { content } => visit(content),
        RequestBody::Form { fields } => fields.iter().for_each(|field| {
            visit(&field.name);
            visit(&field.value);
        }),
    }
}

fn collect_ids(template: &str, ids: &mut BTreeSet<String>) {
    for token in tokens(template) {
        match token {
            Token::Protected { id, .. } => {
                ids.insert(id.to_owned());
            }
            Token::Base64(encoded) => {
                if let Some(inner) = decode_inner(encoded) {
                    collect_ids(&inner, ids);
                }
            }
            Token::Text(_) => {}
        }
    }
}

fn substitute_request(request: SendRequest, secrets: &Secrets) -> Result<SendRequest, HttpError> {
    let apply = |template: &str| substitute(template, secrets);
    let headers = request
        .headers
        .into_iter()
        .map(|header| {
            Ok(Header {
                value: apply(&header.value)?,
                ..header
            })
        })
        .collect::<Result<Vec<_>, HttpError>>()?;
    let body = match request.body {
        RequestBody::None => RequestBody::None,
        RequestBody::Raw { content } => RequestBody::Raw {
            content: apply(&content)?,
        },
        RequestBody::Form { fields } => RequestBody::Form {
            fields: fields
                .into_iter()
                .map(|field| {
                    Ok(FormField {
                        name: apply(&field.name)?,
                        value: apply(&field.value)?,
                        ..field
                    })
                })
                .collect::<Result<Vec<_>, HttpError>>()?,
        },
    };
    Ok(SendRequest {
        method: request.method,
        url: apply(&request.url)?,
        headers,
        body,
    })
}

fn substitute(template: &str, secrets: &Secrets) -> Result<String, HttpError> {
    let mut output = String::with_capacity(template.len());
    for token in tokens(template) {
        match token {
            Token::Text(text) => output.push_str(text),
            Token::Protected { id, url_encoded } => {
                let secret = secret_for(id, secrets)?;
                if url_encoded {
                    output.push_str(&percent_encoded(secret));
                } else {
                    output.push_str(secret);
                }
            }
            Token::Base64(encoded) => {
                let inner = decode_inner(encoded).ok_or_else(|| HttpError::InvalidRequest {
                    message: "a protected value could not be assembled".to_owned(),
                })?;
                let assembled = Zeroizing::new(substitute(&inner, secrets)?);
                output.push_str(&BASE64.encode(assembled.as_bytes()));
            }
        }
    }
    Ok(output)
}

fn secret_for<'a>(id: &str, secrets: &'a Secrets) -> Result<&'a str, HttpError> {
    secrets
        .values
        .get(id)
        .map(|secret| secret.as_str())
        .ok_or_else(|| HttpError::ProtectedValueMissing {
            variable_id: id.to_owned(),
        })
}

fn decode_inner(encoded: &str) -> Option<Zeroizing<String>> {
    let bytes = Zeroizing::new(BASE64.decode(encoded).ok()?);
    String::from_utf8(bytes.to_vec()).ok().map(Zeroizing::new)
}

enum Token<'a> {
    Text(&'a str),
    Protected { id: &'a str, url_encoded: bool },
    Base64(&'a str),
}

fn protected_token(content: &str) -> Token<'_> {
    match content.strip_suffix(URL_ENCODED_SUFFIX) {
        Some(id) => Token::Protected {
            id,
            url_encoded: true,
        },
        None => Token::Protected {
            id: content,
            url_encoded: false,
        },
    }
}

/// Splits a template into plain text and markers. Unknown `⟦…⟧` spans stay as text.
fn tokens(template: &str) -> Vec<Token<'_>> {
    let mut found = Vec::new();
    let mut rest = template;
    while let Some(start) = rest.find(MARKER_OPEN) {
        let after_open = start + MARKER_OPEN.len_utf8();
        let Some(length) = rest[after_open..].find(MARKER_CLOSE) else {
            break;
        };
        let content = &rest[after_open..after_open + length];
        let end = after_open + length + MARKER_CLOSE.len_utf8();
        let marker = content
            .strip_prefix(PROTECTED_PREFIX)
            .map(protected_token)
            .or_else(|| content.strip_prefix(BASE64_PREFIX).map(Token::Base64));
        match marker {
            Some(token) => {
                if start > 0 {
                    found.push(Token::Text(&rest[..start]));
                }
                found.push(token);
                rest = &rest[end..];
            }
            None => {
                found.push(Token::Text(&rest[..end]));
                rest = &rest[end..];
            }
        }
    }
    if !rest.is_empty() {
        found.push(Token::Text(rest));
    }
    found
}

fn json_escaped(secret: &str) -> String {
    let quoted = serde_json::to_string(secret).unwrap_or_default();
    quoted
        .strip_prefix('"')
        .and_then(|text| text.strip_suffix('"'))
        .unwrap_or_default()
        .to_owned()
}

fn percent_encoded(secret: &str) -> String {
    secret
        .bytes()
        .map(|byte| match byte {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                (byte as char).to_string()
            }
            other => format!("%{other:02X}"),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::super::types::{NetworkCause, Redirect};
    use super::*;

    fn secrets(pairs: &[(&str, &str)]) -> Secrets {
        Secrets {
            values: pairs
                .iter()
                .map(|(id, value)| ((*id).to_owned(), Zeroizing::new((*value).to_owned())))
                .collect(),
        }
    }

    fn request_with(url: &str, header_value: &str, body: &str) -> SendRequest {
        SendRequest {
            method: "POST".to_owned(),
            url: url.to_owned(),
            headers: vec![Header {
                name: "X-Token".to_owned(),
                value: header_value.to_owned(),
            }],
            body: RequestBody::Raw {
                content: body.to_owned(),
            },
        }
    }

    #[test]
    fn should_collect_ids_from_every_part_of_the_request() {
        let request = request_with(
            "https://a.test/?k=⟦protected:u1⟧",
            "Bearer ⟦protected:h1⟧",
            "{\"p\":\"⟦protected:b1⟧\"}",
        );

        let ids = referenced_ids(&request);

        assert_eq!(
            ids.into_iter().collect::<Vec<_>>(),
            vec!["b1".to_owned(), "h1".to_owned(), "u1".to_owned()]
        );
    }

    #[test]
    fn should_substitute_markers_in_url_header_and_body() {
        let request = request_with(
            "https://a.test/?k=⟦protected:u1⟧",
            "Bearer ⟦protected:h1⟧",
            "⟦protected:b1⟧",
        );
        let known = secrets(&[
            ("u1", "URLSECRET"),
            ("h1", "HDRSECRET"),
            ("b1", "BODYSECRET"),
        ]);

        let sent = substitute_request(request, &known).expect("substitutes");

        assert_eq!(sent.url, "https://a.test/?k=URLSECRET");
        assert_eq!(sent.headers[0].value, "Bearer HDRSECRET");
        assert!(matches!(sent.body, RequestBody::Raw { content } if content == "BODYSECRET"));
    }

    #[test]
    fn should_encode_basic_auth_after_substituting_when_wrapped_in_a_base64_marker() {
        let template = BASE64.encode("alice:⟦protected:p1⟧");
        let request = request_with("https://a.test", &format!("Basic ⟦base64:{template}⟧"), "");
        let known = secrets(&[("p1", "pa55")]);

        let sent = substitute_request(request, &known).expect("substitutes");

        assert_eq!(
            sent.headers[0].value,
            format!("Basic {}", BASE64.encode("alice:pa55"))
        );
        assert_eq!(
            referenced_ids(&request_with("u", &format!("⟦base64:{template}⟧"), "")).len(),
            1
        );
    }

    #[test]
    fn should_percent_encode_the_value_when_the_marker_is_form_encoded() {
        let known = secrets(&[("p1", "a&b=c d")]);

        let result = substitute("k=⟦protected:p1#url⟧&x=1", &known).expect("substitutes");

        assert_eq!(result, "k=a%26b%3Dc%20d&x=1");
        assert_eq!(
            referenced_ids(&request_with("u", "⟦protected:p1#url⟧", "")).len(),
            1
        );
    }

    #[test]
    fn should_keep_unknown_bracketed_text_untouched() {
        let known = secrets(&[]);

        let result = substitute("keep ⟦other:thing⟧ and ⟦ unclosed", &known).expect("substitutes");

        assert_eq!(result, "keep ⟦other:thing⟧ and ⟦ unclosed");
    }

    #[test]
    fn should_fail_when_a_marker_has_no_value() {
        let result = substitute("⟦protected:missing⟧", &secrets(&[]));

        assert!(matches!(
            result,
            Err(HttpError::ProtectedValueMissing { variable_id }) if variable_id == "missing"
        ));
    }

    #[test]
    fn should_mask_plain_json_escaped_and_url_encoded_spellings() {
        let known = secrets(&[("s", "pa\"ss word")]);

        let masked = known.mask(r#"plain pa"ss word json pa\"ss word url pa%22ss%20word end"#);

        assert_eq!(masked, format!("plain {MASK} json {MASK} url {MASK} end"));
    }

    #[test]
    fn should_not_mask_anything_when_the_secret_is_empty() {
        let known = secrets(&[("s", "")]);

        assert_eq!(known.mask("untouched"), "untouched");
    }

    #[test]
    fn should_mask_headers_body_and_network_errors_of_the_response() {
        let known = secrets(&[("s", "TOPSECRET")]);
        let response = SendResponse {
            status: 200,
            status_text: "OK".to_owned(),
            headers: vec![Header {
                name: "x-echo".to_owned(),
                value: "TOPSECRET".to_owned(),
            }],
            body_text: Some("{\"echo\":\"TOPSECRET\"}".to_owned()),
            binary_body: None,
            size: 20,
            time_ms: 1,
            phases: vec![],
            http_version: "HTTP/1.1".to_owned(),
            server_address: None,
            redirects: vec![Redirect {
                status: 302,
                from: "https://a.test/?k=TOPSECRET".to_owned(),
                to: "https://b.test".to_owned(),
            }],
        };

        let masked = known.mask_response(response);
        let error = known.mask_error(HttpError::Network {
            cause: NetworkCause::Other,
            message: "failed for https://a.test/?k=TOPSECRET".to_owned(),
        });

        assert_eq!(masked.headers[0].value, MASK);
        assert!(!masked.redirects[0].from.contains("TOPSECRET"));
        assert_eq!(masked.body_text.as_deref(), Some("{\"echo\":\"••••\"}"));
        assert!(
            matches!(error, HttpError::Network { message, .. } if !message.contains("TOPSECRET"))
        );
    }
}
