use std::error::Error as StdError;
use std::future::Future;
use std::sync::Arc;
use std::time::{Duration, Instant};

use reqwest::header::{HeaderName, HeaderValue};
use reqwest::multipart::{Form, Part};
use reqwest::redirect::Policy;
use reqwest::{Client, Method, RequestBuilder, Url};
use tokio::sync::oneshot;
use tower::util::MapFutureLayer;

use super::cause::network_cause;
use super::probe::{Progress, Recorder, TimedResolver, millis};
use super::types::{
    FieldKind, FormField, Header, HttpError, NetworkCause, Phase, Redirect, RequestBody,
    SendOptions, SendRequest, SendResponse,
};

const MAX_REDIRECTS: usize = 10;
const USER_AGENT: &str = concat!("Moray/", env!("CARGO_PKG_VERSION"));

pub async fn send(
    request: SendRequest,
    options: &SendOptions,
    cancelled: oneshot::Receiver<()>,
    progress: Progress,
) -> Result<SendResponse, HttpError> {
    let recorder = Recorder::new(progress);
    let client = build_client(options, &recorder)?;
    let builder = build_request(&client, request).await?;
    let started = Instant::now();

    tokio::select! {
        _ = cancelled => Err(HttpError::Cancelled),
        outcome = execute(builder, started, &recorder) => outcome,
    }
}

fn build_client(options: &SendOptions, recorder: &Arc<Recorder>) -> Result<Client, HttpError> {
    let connecting = Arc::clone(recorder);
    let mut builder = Client::builder()
        .user_agent(USER_AGENT)
        .redirect(redirect_policy(options, recorder))
        .danger_accept_invalid_certs(options.ignore_ssl_errors)
        .dns_resolver(TimedResolver(Arc::clone(recorder)))
        .connector_layer(MapFutureLayer::new(move |connection| {
            timed(connection, Arc::clone(&connecting))
        }));
    if options.timeout_ms > 0 {
        builder = builder.timeout(Duration::from_millis(options.timeout_ms));
    }
    builder.build().map_err(|error| HttpError::Network {
        cause: NetworkCause::Other,
        message: describe(&error),
    })
}

async fn timed<T, E>(
    connection: impl Future<Output = Result<T, E>>,
    recorder: Arc<Recorder>,
) -> Result<T, E> {
    let started = Instant::now();
    let outcome = connection.await;
    if outcome.is_ok() {
        recorder.connected(started.elapsed());
    }
    outcome
}

fn leaves_first_host(next: &Url, previous: &[Url]) -> bool {
    let origin = |url: &Url| {
        (
            url.host_str().map(str::to_owned),
            url.port_or_known_default(),
        )
    };
    previous
        .first()
        .is_some_and(|first| origin(first) != origin(next))
}

fn redirect_policy(options: &SendOptions, recorder: &Arc<Recorder>) -> Policy {
    if !options.follow_redirects {
        return Policy::none();
    }
    let recorder = Arc::clone(recorder);
    let keep_to_first_host = options.keep_to_first_host;
    Policy::custom(move |attempt| {
        if keep_to_first_host && leaves_first_host(attempt.url(), attempt.previous()) {
            return attempt.stop();
        }
        if attempt.previous().len() > MAX_REDIRECTS {
            return attempt.error("too many redirects");
        }
        recorder.redirected(Redirect {
            status: attempt.status().as_u16(),
            from: attempt
                .previous()
                .last()
                .map(ToString::to_string)
                .unwrap_or_default(),
            to: attempt.url().to_string(),
        });
        attempt.follow()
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

async fn execute(
    builder: RequestBuilder,
    started: Instant,
    recorder: &Recorder,
) -> Result<SendResponse, HttpError> {
    let response = builder
        .send()
        .await
        .map_err(|error| map_error(error, recorder))?;
    let headers_after = started.elapsed();
    recorder.report(Phase::Wait, headers_after);
    let http_version = format!("{:?}", response.version());
    let server_address = response.remote_addr().map(|address| address.to_string());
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
    let bytes = response
        .bytes()
        .await
        .map_err(|error| map_error(error, recorder))?;
    let total = started.elapsed();

    let body_text = decode_body(&bytes, content_type.as_deref());
    Ok(SendResponse {
        status: status.as_u16(),
        status_text: status.canonical_reason().unwrap_or_default().to_owned(),
        headers,
        size: bytes.len() as u64,
        binary_body: body_text.is_none().then(|| bytes.to_vec()),
        body_text,
        time_ms: millis(total),
        phases: recorder.timings(headers_after, total),
        http_version,
        server_address,
        redirects: recorder.redirects(),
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

fn map_error(error: reqwest::Error, recorder: &Recorder) -> HttpError {
    if error.is_timeout() {
        return HttpError::Timeout;
    }
    if error.is_builder() {
        return HttpError::InvalidRequest {
            message: describe(&error),
        };
    }
    HttpError::Network {
        cause: network_cause(&error, recorder.dns_failed()),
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
            keep_to_first_host: false,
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

    fn silent() -> Progress {
        Arc::new(|_| {})
    }

    fn never_cancelled() -> oneshot::Receiver<()> {
        let (sender, receiver) = oneshot::channel();
        std::mem::forget(sender);
        receiver
    }

    #[tokio::test]
    async fn should_return_status_headers_body_and_size() {
        let (url, _server) = serve(vec![ok("hello")]).await;

        let response = send(get(url), &options(), never_cancelled(), silent())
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

        send(request, &options(), never_cancelled(), silent())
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

        send(get(url), &options(), never_cancelled(), silent())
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

        send(request, &options(), never_cancelled(), silent())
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

        let response = send(get(url), &options(), never_cancelled(), silent())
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

        let response = send(get(url), &no_redirects, never_cancelled(), silent())
            .await
            .expect("request succeeds");

        assert_eq!(response.status, 302);
    }

    #[test]
    fn should_tell_when_a_redirect_leaves_the_first_host() {
        let url = |text: &str| Url::parse(text).expect("valid url");
        let first = [url("https://a.test/x")];

        assert!(!leaves_first_host(&url("https://a.test:443/y"), &first));
        assert!(leaves_first_host(&url("https://b.test/x"), &first));
        assert!(leaves_first_host(&url("https://a.test:8443/x"), &first));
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

        let outcome = send(get(url), &short, never_cancelled(), silent()).await;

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

        let outcome = send(get(url), &options(), cancelled, silent()).await;

        assert!(matches!(outcome, Err(HttpError::Cancelled)));
    }

    #[tokio::test]
    async fn should_report_a_network_error_when_the_connection_is_refused() {
        let listener = TcpListener::bind("127.0.0.1:0")
            .await
            .expect("port is free");
        let url = format!("http://{}", listener.local_addr().expect("address exists"));
        drop(listener);

        let outcome = send(get(url), &options(), never_cancelled(), silent()).await;

        assert!(matches!(
            outcome,
            Err(HttpError::Network {
                cause: NetworkCause::Refused,
                ..
            })
        ));
    }

    #[tokio::test]
    async fn should_report_the_phases_and_the_redirects_it_went_through() {
        let (url, _server) = serve(vec![
            reply("HTTP/1.1 302 Found\r\nLocation: /final\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"),
            ok("done"),
        ])
        .await;
        let seen = Arc::new(std::sync::Mutex::new(Vec::new()));
        let sink = Arc::clone(&seen);
        let progress: Progress = Arc::new(move |timing: super::super::types::PhaseTiming| {
            sink.lock().expect("not poisoned").push(timing.phase);
        });

        let response = send(get(url.clone()), &options(), never_cancelled(), progress)
            .await
            .expect("request succeeds");

        let phases: Vec<Phase> = response.phases.iter().map(|timing| timing.phase).collect();
        assert_eq!(phases, vec![Phase::Connect, Phase::Wait, Phase::Download]);
        assert_eq!(
            *seen.lock().expect("not poisoned"),
            vec![Phase::Connect, Phase::Connect, Phase::Wait]
        );
        assert_eq!(response.http_version, "HTTP/1.1");
        assert_eq!(response.redirects.len(), 1);
        assert_eq!(response.redirects[0].status, 302);
        assert_eq!(response.redirects[0].to, format!("{url}/final"));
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
            send(bad_method, &options(), never_cancelled(), silent()).await,
            Err(HttpError::InvalidRequest { .. })
        ));
        assert!(matches!(
            send(bad_header, &options(), never_cancelled(), silent()).await,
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

        let outcome = send(request, &options(), never_cancelled(), silent()).await;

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
