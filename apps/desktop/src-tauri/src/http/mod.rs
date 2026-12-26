mod cause;
mod client;
pub mod download;
mod probe;
mod protected;
mod types;

use std::collections::HashMap;
use std::sync::{Arc, Mutex, PoisonError};

use tauri::State;
use tauri::ipc::Channel;
use tokio::sync::oneshot;

pub use protected::ProtectedPayload;
pub use types::{HttpError, PhaseTiming, SendOptions, SendRequest, SendResponse};

use crate::vault::VaultService;

/// In-flight requests by id, so `http_cancel` can interrupt them.
#[derive(Default)]
pub struct HttpRequests(Mutex<HashMap<String, oneshot::Sender<()>>>);

impl HttpRequests {
    fn register(&self, request_id: String, canceller: oneshot::Sender<()>) {
        self.lock().insert(request_id, canceller);
    }

    fn finish(&self, request_id: &str) {
        self.lock().remove(request_id);
    }

    fn cancel(&self, request_id: &str) {
        if let Some(canceller) = self.lock().remove(request_id) {
            // The receiver is gone when the request already finished; nothing left to cancel.
            let _ = canceller.send(());
        }
    }

    fn lock(&self) -> std::sync::MutexGuard<'_, HashMap<String, oneshot::Sender<()>>> {
        self.0.lock().unwrap_or_else(PoisonError::into_inner)
    }
}

#[tauri::command]
pub async fn http_send(
    requests: State<'_, HttpRequests>,
    bodies: State<'_, download::BinaryBodies>,
    vault: State<'_, VaultService>,
    request_id: String,
    request: SendRequest,
    options: SendOptions,
    protected: Option<ProtectedPayload>,
    progress: Channel<PhaseTiming>,
) -> Result<SendResponse, HttpError> {
    // Protected values are decrypted and substituted here, so they never reach the webview;
    // whatever the server echoes back is masked before it leaves Rust.
    let (request, secrets) = protected::prepare(request, protected.as_ref(), &vault)?;
    let (canceller, cancelled) = oneshot::channel();
    requests.register(request_id.clone(), canceller);
    let body_id = request_id.clone();
    let progress: probe::Progress = Arc::new(move |timing| {
        // The window may be gone; the request still has to finish.
        let _ = progress.send(timing);
    });
    let result = client::send(request, &options, cancelled, progress).await;
    requests.finish(&request_id);
    result
        .map(|mut response| {
            if let Some(bytes) = response.binary_body.take() {
                bodies.keep(body_id, bytes);
            }
            secrets.mask_response(response)
        })
        .map_err(|error| secrets.mask_error(error))
}

#[tauri::command]
pub fn http_cancel(requests: State<'_, HttpRequests>, request_id: String) {
    requests.cancel(&request_id);
}
