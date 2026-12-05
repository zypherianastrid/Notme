pub mod commands;
pub mod db;
pub mod error;
pub mod models;

use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_window_state::Builder::default().build())
        .plugin(tauri_plugin_clipboard_manager::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("failed to resolve Notme app_data_dir");
            let db_path = app_data_dir.join("notme.db");
            let pool = db::init_database(&db_path).expect("failed to initialize Notme SQLite DB");
            app.manage(pool);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_health,
            commands::list_workspaces,
            commands::create_workspace,
            commands::update_workspace,
            commands::delete_workspace,
            commands::list_pages,
            commands::get_page,
            commands::create_page,
            commands::update_page,
            commands::move_page,
            commands::trash_page,
            commands::restore_page,
            commands::delete_page_permanently,
            commands::list_blocks,
            commands::replace_page_blocks,
            commands::sync_page_links,
            commands::get_backlinks,
            commands::list_workspace_links,
            commands::list_databases,
            commands::get_database,
            commands::create_database,
            commands::update_database,
            commands::list_database_rows,
            commands::upsert_database_row,
            commands::delete_database_row,
            commands::list_snapshots,
            commands::create_snapshot,
            commands::restore_snapshot,
            commands::list_tags,
            commands::create_tag,
            commands::assign_page_tag,
            commands::remove_page_tag,
            commands::list_page_tags,
            commands::search_workspace,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Notme tauri application");
}
