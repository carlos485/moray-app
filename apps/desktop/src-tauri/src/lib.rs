mod db;
mod http;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .manage(http::HttpRequests::default())
        .invoke_handler(tauri::generate_handler![
            db::db_transaction,
            http::http_send,
            http::http_cancel
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
