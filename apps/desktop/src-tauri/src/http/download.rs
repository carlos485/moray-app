//! Saving a response body to the Downloads folder.

use std::collections::VecDeque;
use std::path::PathBuf;
use std::sync::{Mutex, PoisonError};
use std::time::{SystemTime, UNIX_EPOCH};

use tauri::{AppHandle, Manager, State};
use tauri_plugin_opener::OpenerExt;

/// Binary bodies kept in memory so they can be saved later; the oldest go first.
const KEPT_BYTES_LIMIT: usize = 100 * 1024 * 1024;

/// Binary bodies never reach the webview, so they wait here until the user saves them.
#[derive(Default)]
pub struct BinaryBodies(Mutex<VecDeque<(String, Vec<u8>)>>);

impl BinaryBodies {
    pub fn keep(&self, request_id: String, bytes: Vec<u8>) {
        let mut kept = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        kept.push_back((request_id, bytes));
        while kept.iter().map(|(_, bytes)| bytes.len()).sum::<usize>() > KEPT_BYTES_LIMIT
            && kept.len() > 1
        {
            kept.pop_front();
        }
    }

    fn get(&self, request_id: &str) -> Option<Vec<u8>> {
        let kept = self.0.lock().unwrap_or_else(PoisonError::into_inner);
        kept.iter()
            .find(|(id, _)| id == request_id)
            .map(|(_, bytes)| bytes.clone())
    }
}

/// The extension comes from a closed list, never from a name the server chose.
fn extension_for(content_type: &str) -> &'static str {
    let essence = content_type.split(';').next().unwrap_or_default().trim();
    match essence.to_lowercase().as_str() {
        "application/json" => "json",
        "application/pdf" => "pdf",
        "application/xml" | "text/xml" => "xml",
        "application/zip" => "zip",
        "image/gif" => "gif",
        "image/jpeg" => "jpg",
        "image/png" => "png",
        "image/webp" => "webp",
        "text/csv" => "csv",
        "text/html" => "html",
        "text/plain" => "txt",
        _ => "bin",
    }
}

/// Only what the system shows without running anything.
fn can_be_opened(extension: &str) -> bool {
    matches!(extension, "gif" | "jpg" | "pdf" | "png" | "txt" | "webp")
}

/// `text` is what the UI shows (already masked); binary bodies are looked up by request.
#[tauri::command]
pub fn save_response_body(
    app: AppHandle,
    bodies: State<'_, BinaryBodies>,
    request_id: String,
    content_type: String,
    text: Option<String>,
    open: bool,
) -> Result<PathBuf, String> {
    let bytes = match text {
        Some(text) => text.into_bytes(),
        None => bodies
            .get(&request_id)
            .ok_or("the body is no longer in memory")?,
    };
    let extension = extension_for(&content_type);
    let stamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_millis();
    let path = app
        .path()
        .download_dir()
        .map_err(|error| error.to_string())?
        .join(format!("response-{stamp}.{extension}"));
    std::fs::write(&path, bytes).map_err(|error| error.to_string())?;
    if open && can_be_opened(extension) {
        app.opener()
            .open_path(path.to_string_lossy(), None::<&str>)
            .map_err(|error| error.to_string())?;
    }
    Ok(path)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn should_name_files_from_a_closed_list_and_open_only_harmless_ones() {
        assert_eq!(extension_for("Application/PDF; charset=binary"), "pdf");
        assert_eq!(extension_for("application/x-msdownload"), "bin");
        assert!(can_be_opened("pdf"));
        assert!(!can_be_opened("html"));
        assert!(!can_be_opened("bin"));
    }

    #[test]
    fn should_forget_the_oldest_bodies_past_the_limit() {
        let bodies = BinaryBodies::default();
        bodies.keep("old".to_owned(), vec![0; KEPT_BYTES_LIMIT]);

        bodies.keep("new".to_owned(), vec![1]);

        assert_eq!(bodies.get("old"), None);
        assert_eq!(bodies.get("new"), Some(vec![1]));
    }
}
