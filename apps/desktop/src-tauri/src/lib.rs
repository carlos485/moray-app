mod biometric;
mod db;
mod http;
mod keychain;
mod local_files;
#[cfg(windows)]
mod system_lock;
mod vault;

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
        .manage(http::download::BinaryBodies::default())
        .manage(vault::system_vault())
        .setup(|app| {
            // The installer registers moray:// for release builds; `tauri dev` has no
            // installer, so the scheme is registered at runtime.
            #[cfg(all(debug_assertions, any(windows, target_os = "linux")))]
            {
                use tauri_plugin_deep_link::DeepLinkExt;
                app.deep_link().register_all()?;
            }
            #[cfg(windows)]
            if let Some(window) = app.get_webview_window("main") {
                system_lock::watch(&window)?;
            }
            let _ = app;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db::db_transaction,
            http::http_send,
            http::http_cancel,
            http::download::save_response_body,
            keychain::keychain_get,
            keychain::keychain_set,
            keychain::keychain_delete,
            local_files::adopt_legacy_database_command,
            local_files::delete_user_database_command,
            vault::vault_status,
            vault::vault_create,
            vault::vault_open,
            vault::vault_unlock_biometric,
            vault::vault_enable_biometric,
            vault::vault_disable_biometric,
            vault::vault_lock,
            vault::vault_set_lock_with_system,
            vault::vault_set_session_minutes,
            vault::vault_change_master_key,
            vault::vault_renew_recovery_code,
            vault::vault_forget_device,
            vault::vault_encrypt,
            vault::vault_reveal
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
