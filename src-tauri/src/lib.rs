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
        .plugin(
            tauri_plugin_log::Builder::new()
                .max_file_size(2_000_000)
                .rotation_strategy(tauri_plugin_log::RotationStrategy::KeepSome(5))
                .build(),
        )
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir().map_err(|err| {
                log::error!("[Notme] Failed to resolve app_data_dir: {err}");
                eprintln!("[Notme] Failed to resolve app_data_dir: {err}");
                Box::new(err) as Box<dyn std::error::Error>
            })?;
            let db_path = app_data_dir.join("notme.db");
            let pool = db::init_database(&db_path).map_err(|err| {
                log::error!(
                    "[Notme] Failed to initialize SQLite database at {}: {err}",
                    db_path.display()
                );
                eprintln!(
                    "[Notme] Failed to initialize SQLite database at {}: {err}",
                    db_path.display()
                );
                Box::new(err) as Box<dyn std::error::Error>
            })?;
            log::info!("[Notme] SQLite WAL initialized at {}", db_path.display());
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
            commands::get_kv,
            commands::set_kv,
            commands::purge_expired_trash,
            commands::purge_orphan_assets,
            commands::save_local_asset,
            commands::get_log_dir,
            commands::open_log_dir,
        ])
        .run(tauri::generate_context!())
        .unwrap_or_else(|err| {
            eprintln!("[Notme] Fatal runtime error while running desktop shell: {err}");
            std::process::exit(1);
        });
}
