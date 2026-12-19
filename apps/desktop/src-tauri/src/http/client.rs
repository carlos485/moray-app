use std::error::Error as StdError;
use std::time::{Duration, Instant};

use reqwest::header::{HeaderName, HeaderValue};
use reqwest::multipart::{Form, Part};
use reqwest::redirect::Policy;
use reqwest::{Client, Method, RequestBuilder};
use tokio::sync::oneshot;

use super::types::{
    FieldKind, FormField, Header, HttpError, RequestBody, SendOptions, SendRequest, SendResponse,
};

const MAX_REDIRECTS: usize = 10;
const USER_AGENT: &str = concat!("Moray/", env!("CARGO_PKG_VERSION"));

pub async fn send(
    request: SendRequest,
    options: &SendOptions,
    cancelled: oneshot::Receiver<()>,
) -> Result<SendResponse, HttpError> {
    let client = build_client(options)?;
    let builder = build_request(&client, request).await?;
    let started = Instant::now();

    tokio::select! {
        _ = cancelled => Err(HttpError::Cancelled),
        outcome = execute(builder, started) => outcome,
    }
}

fn build_client(options: &SendOptions) -> Result<Client, HttpError> {
    let redirects = if options.follow_redirects {
        Policy::limited(MAX_REDIRECTS)
    } else {
        Policy::none()
    };
    let mut builder = Client::builder()
        .user_agent(USER_AGENT)
        .redirect(redirects)
        .danger_accept_invalid_certs(options.ignore_ssl_errors);
    if options.timeout_ms > 0 {
        builder = builder.timeout(Duration::from_millis(options.timeout_ms));
    }
    builder.build().map_err(|error| HttpError::Network {
        message: describe(&error),
    })
}

async fn build_request(client: &Client, request: SendRequest) -> Result<RequestBuilder, HttpError> {
    let method = Method::from_bytes(request.method.to_uppercase().as_bytes()).map_err(|_| {
        HttpError::InvalidRequest {
            message: format!("`{}` is not a valid HTTP method", request.method),
        }
    })?;
    let mut builder = client.request(method, &request.url);

    for header in request.headers {
        builder = builder.header(header_name(&header)?, header_value(&header)?);
    }

    match request.body {
        RequestBody::None => Ok(builder),
        RequestBody::Raw { content } => Ok(builder.body(content)),
        RequestBody::Form { fields } => Ok(builder.multipart(build_form(fields).await?)),
    }
}

fn header_name(header: &Header) -> Result<HeaderName, HttpError> {
    HeaderName::from_bytes(header.name.as_bytes()).map_err(|_| HttpError::InvalidRequest {
        message: format!("`{}` is not a valid header name", header.name),
    })
}

fn header_value(header: &Header) -> Result<HeaderValue, HttpError> {
    HeaderValue::from_str(&header.value).map_err(|_| HttpError::InvalidRequest {
        message: format!(
            "the value of header `{}` has invalid characters",
            header.name
        ),
    })
}

async fn build_form(fields: Vec<FormField>) -> Result<Form, HttpError> {
    let mut form = Form::new();
    for field in fields {
        form = match field.kind {
            FieldKind::Text => form.text(field.name, field.value),
            FieldKind::File => form.part(field.name.clone(), file_part(&field).await?),
        };
    }
    Ok(form)
}

async fn file_part(field: &FormField) -> Result<Part, HttpError> {
    let path = field.file_path.clone().unwrap_or_default();
    let bytes = tokio::fs::read(&path)
        .await
        .map_err(|_| HttpError::FileUnavailable { path: path.clone() })?;
    let file_name = std::path::Path::new(&path)
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.clone());
    Ok(Part::bytes(bytes).file_name(file_name))
}

async fn execute(builder: RequestBuilder, started: Instant) -> Result<SendResponse, HttpError> {
    let response = builder.send().await.map_err(map_error)?;
    let status = response.status();
    let headers: Vec<Header> = response
        .headers()
        .iter()
        .map(|(name, value)| Header {
            name: name.to_string(),
            value: String::from_utf8_lossy(value.as_bytes()).into_owned(),
        })
        .collect();
    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(str::to_owned);
    let bytes = response.bytes().await.map_err(map_error)?;

    Ok(SendResponse {
        status: status.as_u16(),
        status_text: status.canonical_reason().unwrap_or_default().to_owned(),
        headers,
        size: bytes.len() as u64,
        body_text: decode_body(&bytes, content_type.as_deref()),
        time_ms: started.elapsed().as_millis() as u64,
    })
}

fn is_text_content_type(content_type: Option<&str>) -> bool {
    content_type.is_some_and(|value| {
        let value = value.to_lowercase();
        value.starts_with("text/") || value.contains("json") || value.contains("xml")
    })
}

fn decode_body(bytes: &[u8], content_type: Option<&str>) -> Option<String> {
    match std::str::from_utf8(bytes) {
        Ok(text) => Some(text.to_owned()),
        Err(_) if is_text_content_type(content_type) => {
            Some(String::from_utf8_lossy(bytes).into_owned())
        }
        Err(_) => None,
    }
}

fn map_error(error: reqwest::Error) -> HttpError {
    if error.is_timeout() {
        return HttpError::Timeout;
    }
    if error.is_builder() {
        return HttpError::InvalidRequest {
            message: describe(&error),
        };
    }
    HttpError::Network {
        message: describe(&error),
    }
}

/// reqwest hides the useful cause (DNS, refused, TLS) behind `source()`.
fn describe(error: &reqwest::Error) -> String {
    let mut message = error.to_string();
    let mut source = error.source();
    while let Some(cause) = source {
        message.push_str(": ");
        message.push_str(&cause.to_string());
        source = cause.source();
    }
    message
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;
    use tokio::task::JoinHandle;

    struct Reply {
        raw: String,
        delay: Duration,
    }

    fn reply(raw: &str) -> Reply {
        Reply {
            raw: raw.to_string(),
            delay: Duration::ZERO,
        }
    }

    fn ok(body: &str) -> Reply {
        reply(&format!(
            "HTTP/1.1 200 OK\r\nContent-Type: text/plain\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        ))
    }

    async fn read_request(stream: &mut tokio::net::TcpStream) -> String {
        let mut received = Vec::new();
        let mut buffer = [0u8; 1024];
        loop {
            let read = stream.read(&mut buffer).await.expect("request is readable");
            received.extend_from_slice(&buffer[..read]);
            let text = String::from_utf8_lossy(&received).into_owned();
            if let Some(header_end) = text.find("\r\n\r\n") {
                let expected = text
                    .lines()
                    .find_map(|line| {
                        line.to_lowercase()
                            .strip_prefix("content-length:")
                            .map(|v| v.trim().parse::<usize>().unwrap_or(0))
                    })
                    .unwrap_or(0);
                if received.len() >= header_end + 4 + expected {
                    return text;
                }
            }
            if read == 0 {
                return text;
            }
        }
    }

    /// Serves one reply per connection and returns the raw requests it saw.
    async fn serve(replies: Vec<Reply>) -> (String, JoinHandle<Vec<String>>) {
        let listener = TcpListener::bind("127.0.0.1:0")
            .await
            .expect("port is free");
        let address = format!("http://{}", listener.local_addr().expect("address exists"));
        let handle = tokio::spawn(async move {
            let mut seen = Vec::new();
            for reply in replies {
                let (mut stream, _) = listener.accept().await.expect("client connects");
                seen.push(read_request(&mut stream).await);
                tokio::time::sleep(reply.delay).await;
                let _ = stream.write_all(reply.raw.as_bytes()).await;
            }
            seen
        });
        (address, handle)
    }

    fn options() -> SendOptions {
        SendOptions {
            timeout_ms: 5_000,
            follow_redirects: true,
            ignore_ssl_errors: false,
        }
    }

    fn get(url: String) -> SendRequest {
        SendRequest {
            method: "GET".into(),
            url,
            headers: vec![],
            body: RequestBody::None,
        }
    }

    fn never_cancelled() -> oneshot::Receiver<()> {
        let (sender, receiver) = oneshot::channel();
        std::mem::forget(sender);
        receiver
    }

    #[tokio::test]
    async fn should_return_status_headers_body_and_size() {
        let (url, _server) = serve(vec![ok("hello")]).await;

        let response = send(get(url), &options(), never_cancelled())
            .await
            .expect("request succeeds");

        assert_eq!(response.status, 200);
        assert_eq!(response.status_text, "OK");
        assert_eq!(response.body_text.as_deref(), Some("hello"));
        assert_eq!(response.size, 5);
        assert!(
            response
                .headers
                .iter()
                .any(|h| h.name == "content-type" && h.value == "text/plain")
        );
    }

    #[tokio::test]
    async fn should_send_method_headers_and_raw_body() {
        let (url, server) = serve(vec![ok("")]).await;
        let request = SendRequest {
            method: "post".into(),
            url: format!("{url}/users"),
            headers: vec![Header {
                name: "X-Test".into(),
                value: "1".into(),
            }],
            body: RequestBody::Raw {
                content: "{\"a\":1}".into(),
            },
        };

        send(request, &options(), never_cancelled())
            .await
            .expect("request succeeds");

        let seen = server
            .await
            .expect("server finishes")
            .remove(0)
            .to_lowercase();
        assert!(seen.starts_with("post /users http/1.1"));
        assert!(seen.contains("x-test: 1"));
        assert!(seen.ends_with("{\"a\":1}"));
    }

    #[tokio::test]
    async fn should_not_send_an_origin_header() {
        let (url, server) = serve(vec![ok("")]).await;

        send(get(url), &options(), never_cancelled())
            .await
            .expect("request succeeds");

        let seen = server
            .await
            .expect("server finishes")
            .remove(0)
            .to_lowercase();
        assert!(!seen.contains("origin:"));
    }

    #[tokio::test]
    async fn should_let_the_user_override_the_default_user_agent() {
        let (url, server) = serve(vec![ok("")]).await;
        let mut request = get(url);
        request.headers.push(Header {
            name: "User-Agent".into(),
            value: "custom/9".into(),
        });

        send(request, &options(), never_cancelled())
            .await
            .expect("request succeeds");

        let seen = server
            .await
            .expect("server finishes")
            .remove(0)
            .to_lowercase();
        assert!(seen.contains("user-agent: custom/9"));
        assert!(!seen.contains("moray/"));
    }

    #[tokio::test]
    async fn should_follow_redirects_when_enabled() {
        let (url, _server) = serve(vec![
            reply("HTTP/1.1 302 Found\r\nLocation: /final\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"),
            ok("done"),
        ])
        .await;

        let response = send(get(url), &options(), never_cancelled())
            .await
            .expect("request succeeds");

        assert_eq!(response.body_text.as_deref(), Some("done"));
    }

    #[tokio::test]
    async fn should_return_the_redirect_itself_when_following_is_disabled() {
        let (url, _server) = serve(vec![reply(
            "HTTP/1.1 302 Found\r\nLocation: /final\r\nContent-Length: 0\r\nConnection: close\r\n\r\n",
        )])
        .await;
        let no_redirects = SendOptions {
            follow_redirects: false,
            ..options()
        };

        let response = send(get(url), &no_redirects, never_cancelled())
            .await
            .expect("request succeeds");

        assert_eq!(response.status, 302);
    }

    #[tokio::test]
    async fn should_report_timeout_when_the_server_is_too_slow() {
        let (url, _server) = serve(vec![Reply {
            delay: Duration::from_millis(500),
            ..ok("late")
        }])
        .await;
        let short = SendOptions {
            timeout_ms: 100,
            ..options()
        };

        let outcome = send(get(url), &short, never_cancelled()).await;

        assert!(matches!(outcome, Err(HttpError::Timeout)));
    }

    #[tokio::test]
    async fn should_report_cancelled_when_the_request_is_cancelled() {
        let (url, _server) = serve(vec![Reply {
            delay: Duration::from_millis(500),
            ..ok("late")
        }])
        .await;
        let (canceller, cancelled) = oneshot::channel();
        tokio::spawn(async move {
            tokio::time::sleep(Duration::from_millis(50)).await;
            let _ = canceller.send(());
        });

        let outcome = send(get(url), &options(), cancelled).await;

        assert!(matches!(outcome, Err(HttpError::Cancelled)));
    }

    #[tokio::test]
    async fn should_report_a_network_error_when_the_connection_is_refused() {
        let listener = TcpListener::bind("127.0.0.1:0")
            .await
            .expect("port is free");
        let url = format!("http://{}", listener.local_addr().expect("address exists"));
        drop(listener);

        let outcome = send(get(url), &options(), never_cancelled()).await;

        assert!(matches!(outcome, Err(HttpError::Network { .. })));
    }

    #[tokio::test]
    async fn should_reject_an_invalid_method_or_header_without_sending() {
        let bad_method = SendRequest {
            method: "NOT VALID".into(),
            ..get("http://127.0.0.1:1".into())
        };
        let mut bad_header = get("http://127.0.0.1:1".into());
        bad_header.headers.push(Header {
            name: "bad name".into(),
            value: "x".into(),
        });

        assert!(matches!(
            send(bad_method, &options(), never_cancelled()).await,
            Err(HttpError::InvalidRequest { .. })
        ));
        assert!(matches!(
            send(bad_header, &options(), never_cancelled()).await,
            Err(HttpError::InvalidRequest { .. })
        ));
    }

    #[tokio::test]
    async fn should_name_the_missing_file_when_a_form_file_is_unavailable() {
        let request = SendRequest {
            method: "POST".into(),
            url: "http://127.0.0.1:1".into(),
            headers: vec![],
            body: RequestBody::Form {
                fields: vec![FormField {
                    name: "f".into(),
                    kind: FieldKind::File,
                    value: String::new(),
                    file_path: Some("C:\\does\\not\\exist.png".into()),
                }],
            },
        };

        let outcome = send(request, &options(), never_cancelled()).await;

        assert!(
            matches!(outcome, Err(HttpError::FileUnavailable { path }) if path.ends_with("exist.png"))
        );
    }

    #[test]
    fn should_return_no_text_for_binary_bodies_and_lossy_text_for_text_types() {
        let invalid = [0xff, 0xfe, 0x41];

        assert_eq!(
            decode_body(&invalid, Some("application/octet-stream")),
            None
        );
        assert_eq!(
            decode_body(&invalid, Some("text/plain; charset=latin1")).as_deref(),
            Some("\u{fffd}\u{fffd}A")
        );
    }
}
