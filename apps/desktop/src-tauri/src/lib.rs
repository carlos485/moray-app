mod db;
mod http;
mod keychain;
mod local_files;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        // Must be the first plugin so a second launch (e.g. a moray:// link) is forwarded
        // to the running instance instead of opening another window.
        .plugin(tauri_plugin_single_instance::init(
            |app, _arguments, _working_directory| {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
            },
        ))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .manage(http::HttpRequests::default())
        .setup(|app| {
            // The installer registers moray:// for release builds; `tauri dev` has no
            // installer, so the scheme is registered at runtime.
            #[cfg(all(debug_assertions, any(windows, target_os = "linux")))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                app.deep_link().register_all()?;
            }
            let _ = app;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db::db_transaction,
            http::http_send,
            http::http_cancel,
            keychain::keychain_get,
            keychain::keychain_set,
            keychain::keychain_delete,
            local_files::adopt_legacy_database_command,
            local_files::delete_user_database_command
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
