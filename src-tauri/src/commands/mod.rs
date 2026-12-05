use std::path::Path;
use tauri::{Manager, State};
use uuid::Uuid;

use crate::db::pool::DbPool;
use crate::db::repository;
use crate::error::{NotmeError, NotmeResult};
use crate::models::{
    AppHealth, BacklinkInfo, Block, CreateDatabaseInput, CreatePageInput, CreateSnapshotInput,
    CreateTagInput, CreateWorkspaceInput, DatabaseDef, DatabaseRow, Page, PageLink, PageSummary,
    SearchHit, Snapshot, SyncLinkTarget, Tag, UpdateDatabaseInput, UpdatePageInput,
    UpdateWorkspaceInput, UpsertBlockInput, UpsertDatabaseRowInput, Workspace,
};

async fn run_db<T, F>(pool: &DbPool, f: F) -> NotmeResult<T>
where
    T: Send + 'static,
    F: FnOnce(&mut rusqlite::Connection) -> NotmeResult<T> + Send + 'static,
{
    let pool_clone = pool.clone();
    tokio::task::spawn_blocking(move || {
        let mut conn = pool_clone.acquire()?;
        f(&mut conn)
    })
    .await
    .map_err(|e| NotmeError::Pool(format!("Database task panicked: {e}")))?
}

#[tauri::command]
pub async fn app_health(pool: State<'_, DbPool>) -> NotmeResult<AppHealth> {
    run_db(&pool, |conn| {
        let fts5_enabled: bool = conn
            .query_row(
                "SELECT COUNT(1) > 0 FROM pragma_compile_options WHERE compile_options LIKE '%FTS5%'",
                [],
                |row| row.get(0),
            )
            .unwrap_or(true);

        Ok(AppHealth {
            status: "ok".to_string(),
            version: env!("CARGO_PKG_VERSION").to_string(),
            db_engine: "SQLite WAL".to_string(),
            fts5_enabled,
        })
    })
    .await
}

// --- Workspaces ---

#[tauri::command]
pub async fn list_workspaces(pool: State<'_, DbPool>) -> NotmeResult<Vec<Workspace>> {
    run_db(&pool, |conn| repository::list_workspaces(conn)).await
}

#[tauri::command]
pub async fn create_workspace(
    pool: State<'_, DbPool>,
    input: CreateWorkspaceInput,
) -> NotmeResult<Workspace> {
    run_db(&pool, move |conn| repository::create_workspace(conn, input)).await
}

#[tauri::command]
pub async fn update_workspace(
    pool: State<'_, DbPool>,
    input: UpdateWorkspaceInput,
) -> NotmeResult<Workspace> {
    run_db(&pool, move |conn| repository::update_workspace(conn, input)).await
}

#[tauri::command]
pub async fn delete_workspace(
    pool: State<'_, DbPool>,
    workspace_id: String,
) -> NotmeResult<()> {
    run_db(&pool, move |conn| repository::delete_workspace(conn, &workspace_id)).await
}

// --- Pages ---

#[tauri::command]
pub async fn list_pages(
    pool: State<'_, DbPool>,
    workspace_id: String,
    include_trashed: Option<bool>,
) -> NotmeResult<Vec<PageSummary>> {
    let trashed = include_trashed.unwrap_or(false);
    run_db(&pool, move |conn| repository::list_pages(conn, &workspace_id, trashed)).await
}

#[tauri::command]
pub async fn get_page(pool: State<'_, DbPool>, page_id: String) -> NotmeResult<Page> {
    run_db(&pool, move |conn| repository::get_page(conn, &page_id)).await
}

#[tauri::command]
pub async fn create_page(
    pool: State<'_, DbPool>,
    input: CreatePageInput,
) -> NotmeResult<Page> {
    run_db(&pool, move |conn| repository::create_page(conn, input)).await
}

#[tauri::command]
pub async fn update_page(
    pool: State<'_, DbPool>,
    input: UpdatePageInput,
) -> NotmeResult<Page> {
    run_db(&pool, move |conn| repository::update_page(conn, input)).await
}

#[tauri::command]
pub async fn move_page(
    pool: State<'_, DbPool>,
    page_id: String,
    parent_id: Option<String>,
    sort_order: i64,
) -> NotmeResult<Page> {
    run_db(&pool, move |conn| {
        repository::move_page(conn, &page_id, parent_id, sort_order)
    })
    .await
}

#[tauri::command]
pub async fn trash_page(pool: State<'_, DbPool>, page_id: String) -> NotmeResult<Page> {
    run_db(&pool, move |conn| repository::trash_page(conn, &page_id)).await
}

#[tauri::command]
pub async fn restore_page(pool: State<'_, DbPool>, page_id: String) -> NotmeResult<Page> {
    run_db(&pool, move |conn| repository::restore_page(conn, &page_id)).await
}

#[tauri::command]
pub async fn delete_page_permanently(
    app: tauri::AppHandle,
    pool: State<'_, DbPool>,
    page_id: String,
) -> NotmeResult<()> {
    let assets_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| NotmeError::Io(std::io::Error::other(e.to_string())))?
        .join("assets");
    run_db(&pool, move |conn| {
        repository::delete_page_permanently(conn, &page_id)?;
        let _ = repository::purge_orphan_assets(conn, &assets_dir);
        Ok(())
    })
    .await
}

#[tauri::command]
pub async fn purge_orphan_assets(
    app: tauri::AppHandle,
    pool: State<'_, DbPool>,
) -> NotmeResult<usize> {
    let assets_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| NotmeError::Io(std::io::Error::other(e.to_string())))?
        .join("assets");
    run_db(&pool, move |conn| {
        repository::purge_orphan_assets(conn, &assets_dir)
    })
    .await
}

// --- Blocks ---

#[tauri::command]
pub async fn list_blocks(pool: State<'_, DbPool>, page_id: String) -> NotmeResult<Vec<Block>> {
    run_db(&pool, move |conn| repository::list_blocks(conn, &page_id)).await
}

#[tauri::command]
pub async fn replace_page_blocks(
    pool: State<'_, DbPool>,
    page_id: String,
    blocks: Vec<UpsertBlockInput>,
) -> NotmeResult<Vec<Block>> {
    run_db(&pool, move |conn| {
        repository::replace_page_blocks(conn, &page_id, blocks)
    })
    .await
}

// --- Links & Backlinks ---

#[tauri::command]
pub async fn sync_page_links(
    pool: State<'_, DbPool>,
    workspace_id: String,
    source_page_id: String,
    targets: Vec<SyncLinkTarget>,
) -> NotmeResult<Vec<PageLink>> {
    run_db(&pool, move |conn| {
        repository::sync_page_links(conn, &workspace_id, &source_page_id, targets)
    })
    .await
}

#[tauri::command]
pub async fn get_backlinks(
    pool: State<'_, DbPool>,
    target_page_id: String,
) -> NotmeResult<Vec<BacklinkInfo>> {
    run_db(&pool, move |conn| repository::get_backlinks(conn, &target_page_id)).await
}

#[tauri::command]
pub async fn list_workspace_links(
    pool: State<'_, DbPool>,
    workspace_id: String,
) -> NotmeResult<Vec<PageLink>> {
    run_db(&pool, move |conn| repository::list_workspace_links(conn, &workspace_id)).await
}

// --- Databases ---

#[tauri::command]
pub async fn list_databases(
    pool: State<'_, DbPool>,
    workspace_id: String,
) -> NotmeResult<Vec<DatabaseDef>> {
    run_db(&pool, move |conn| repository::list_databases(conn, &workspace_id)).await
}

#[tauri::command]
pub async fn get_database(
    pool: State<'_, DbPool>,
    database_id: String,
) -> NotmeResult<DatabaseDef> {
    run_db(&pool, move |conn| repository::get_database(conn, &database_id)).await
}

#[tauri::command]
pub async fn create_database(
    pool: State<'_, DbPool>,
    input: CreateDatabaseInput,
) -> NotmeResult<DatabaseDef> {
    run_db(&pool, move |conn| repository::create_database(conn, input)).await
}

#[tauri::command]
pub async fn update_database(
    pool: State<'_, DbPool>,
    input: UpdateDatabaseInput,
) -> NotmeResult<DatabaseDef> {
    run_db(&pool, move |conn| repository::update_database(conn, input)).await
}

#[tauri::command]
pub async fn list_database_rows(
    pool: State<'_, DbPool>,
    database_id: String,
) -> NotmeResult<Vec<DatabaseRow>> {
    run_db(&pool, move |conn| repository::list_database_rows(conn, &database_id)).await
}

#[tauri::command]
pub async fn upsert_database_row(
    pool: State<'_, DbPool>,
    input: UpsertDatabaseRowInput,
) -> NotmeResult<DatabaseRow> {
    run_db(&pool, move |conn| repository::upsert_database_row(conn, input)).await
}

#[tauri::command]
pub async fn delete_database_row(
    pool: State<'_, DbPool>,
    row_id: String,
) -> NotmeResult<()> {
    run_db(&pool, move |conn| repository::delete_database_row(conn, &row_id)).await
}

// --- Snapshots ---

#[tauri::command]
pub async fn list_snapshots(
    pool: State<'_, DbPool>,
    page_id: String,
) -> NotmeResult<Vec<Snapshot>> {
    run_db(&pool, move |conn| repository::list_snapshots(conn, &page_id)).await
}

#[tauri::command]
pub async fn create_snapshot(
    pool: State<'_, DbPool>,
    input: CreateSnapshotInput,
) -> NotmeResult<Snapshot> {
    run_db(&pool, move |conn| repository::create_snapshot(conn, input)).await
}

#[tauri::command]
pub async fn restore_snapshot(
    pool: State<'_, DbPool>,
    snapshot_id: String,
) -> NotmeResult<Page> {
    run_db(&pool, move |conn| repository::restore_snapshot(conn, &snapshot_id)).await
}

// --- Tags ---

#[tauri::command]
pub async fn list_tags(pool: State<'_, DbPool>, workspace_id: String) -> NotmeResult<Vec<Tag>> {
    run_db(&pool, move |conn| repository::list_tags(conn, &workspace_id)).await
}

#[tauri::command]
pub async fn create_tag(pool: State<'_, DbPool>, input: CreateTagInput) -> NotmeResult<Tag> {
    run_db(&pool, move |conn| repository::create_tag(conn, input)).await
}

#[tauri::command]
pub async fn assign_page_tag(
    pool: State<'_, DbPool>,
    page_id: String,
    tag_id: String,
) -> NotmeResult<()> {
    run_db(&pool, move |conn| repository::assign_page_tag(conn, &page_id, &tag_id)).await
}

#[tauri::command]
pub async fn remove_page_tag(
    pool: State<'_, DbPool>,
    page_id: String,
    tag_id: String,
) -> NotmeResult<()> {
    run_db(&pool, move |conn| repository::remove_page_tag(conn, &page_id, &tag_id)).await
}

#[tauri::command]
pub async fn list_page_tags(pool: State<'_, DbPool>, page_id: String) -> NotmeResult<Vec<Tag>> {
    run_db(&pool, move |conn| repository::list_page_tags(conn, &page_id)).await
}

// --- Search ---

#[tauri::command]
pub async fn search_workspace(
    pool: State<'_, DbPool>,
    workspace_id: String,
    query: String,
    limit: Option<i64>,
) -> NotmeResult<Vec<SearchHit>> {
    let max_rows = limit.unwrap_or(25);
    run_db(&pool, move |conn| {
        repository::search_workspace(conn, &workspace_id, &query, max_rows)
    })
    .await
}

// --- Key-Value Store (UI prefs, canvas, synced blocks, templates) ---

#[tauri::command]
pub async fn get_kv(
    pool: State<'_, DbPool>,
    scope: String,
    key: String,
) -> NotmeResult<Option<String>> {
    run_db(&pool, move |conn| repository::get_kv(conn, &scope, &key)).await
}

#[tauri::command]
pub async fn set_kv(
    pool: State<'_, DbPool>,
    scope: String,
    key: String,
    value_json: String,
) -> NotmeResult<()> {
    run_db(&pool, move |conn| repository::set_kv(conn, &scope, &key, &value_json)).await
}

#[tauri::command]
pub async fn purge_expired_trash(
    pool: State<'_, DbPool>,
    retention_days: Option<i64>,
) -> NotmeResult<i64> {
    let days = retention_days.unwrap_or(30).max(1);
    run_db(&pool, move |conn| {
        repository::purge_expired_trash(conn, days).map(|n| n as i64)
    })
    .await
}

// --- Local Media Asset Storage (F-09) ---

const MAX_ASSET_BYTES: usize = 15 * 1024 * 1024;
const ALLOWED_ASSET_EXTS: &[&str] = &[
    "png", "jpg", "jpeg", "webp", "gif", "svg", "pdf", "mp4", "webm", "mp3", "wav", "ogg",
    "txt", "md", "json", "csv",
];

fn decode_base64_payload(input: &str) -> NotmeResult<Vec<u8>> {
    let payload = input
        .split_once(";base64,")
        .map(|(_, rest)| rest)
        .unwrap_or(input);

    let mut out = Vec::with_capacity((payload.len() * 3) / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;

    for b in payload.bytes() {
        if b.is_ascii_whitespace() {
            continue;
        }
        if b == b'=' {
            break;
        }
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => {
                return Err(NotmeError::InvalidInput(
                    "Invalid base64 character in uploaded asset".to_string(),
                ))
            }
        };
        buf = (buf << 6) | u32::from(val);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xFF) as u8);
            if out.len() > MAX_ASSET_BYTES {
                return Err(NotmeError::InvalidInput(
                    "Asset exceeds maximum allowed size (15 MB)".to_string(),
                ));
            }
        }
    }
    Ok(out)
}

pub fn write_asset_to_dir(assets_dir: &Path, filename: &str, data_base64: &str) -> NotmeResult<String> {
    let raw_ext = Path::new(filename)
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();

    if !ALLOWED_ASSET_EXTS.contains(&raw_ext.as_str()) {
        return Err(NotmeError::InvalidInput(format!(
            "Unsupported file extension '.{raw_ext}'"
        )));
    }

    let bytes = decode_base64_payload(data_base64)?;
    if bytes.is_empty() {
        return Err(NotmeError::InvalidInput("Asset payload is empty".to_string()));
    }

    std::fs::create_dir_all(assets_dir)?;
    let target = assets_dir.join(format!("{}.{}", Uuid::new_v4(), raw_ext));
    std::fs::write(&target, &bytes)?;
    Ok(target.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn save_local_asset(
    app: tauri::AppHandle,
    filename: String,
    data_base64: String,
) -> NotmeResult<String> {
    let assets_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| NotmeError::Io(std::io::Error::other(e.to_string())))?
        .join("assets");
    tokio::task::spawn_blocking(move || write_asset_to_dir(&assets_dir, &filename, &data_base64))
        .await
        .map_err(|e| NotmeError::Pool(format!("Asset write task panicked: {e}")))?
}

#[tauri::command]
pub async fn get_log_dir(app: tauri::AppHandle) -> NotmeResult<String> {
    let log_dir = app
        .path()
        .app_log_dir()
        .map_err(|e| NotmeError::Io(std::io::Error::other(e.to_string())))?;
    std::fs::create_dir_all(&log_dir)?;
    Ok(log_dir.to_string_lossy().to_string())
}

#[tauri::command]
pub async fn open_log_dir(app: tauri::AppHandle) -> NotmeResult<String> {
    let log_dir = app
        .path()
        .app_log_dir()
        .map_err(|e| NotmeError::Io(std::io::Error::other(e.to_string())))?;
    std::fs::create_dir_all(&log_dir)?;
    let path_str = log_dir.to_string_lossy().to_string();

    #[cfg(target_os = "windows")]
    let spawn_res = std::process::Command::new("explorer").arg(&log_dir).spawn();
    #[cfg(target_os = "macos")]
    let spawn_res = std::process::Command::new("open").arg(&log_dir).spawn();
    #[cfg(all(unix, not(target_os = "macos")))]
    let spawn_res = std::process::Command::new("xdg-open").arg(&log_dir).spawn();

    if let Err(err) = spawn_res {
        log::warn!("Failed to open OS file manager for log directory {}: {err}", path_str);
    }

    Ok(path_str)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn write_asset_validates_extension_and_writes_file() {
        let tmp = std::env::temp_dir().join(format!("notme-assets-{}", Uuid::new_v4()));
        // Valid PNG header bytes base64
        let saved = write_asset_to_dir(&tmp, "cover.PNG", "data:image/png;base64,iVBORw0KGgo=")
            .expect("valid png asset must save");
        assert!(Path::new(&saved).exists());
        assert!(saved.ends_with(".png"));

        let rejected = write_asset_to_dir(&tmp, "script.exe", "SGVsbG8=");
        assert!(rejected.is_err());

        let _ = std::fs::remove_dir_all(&tmp);
    }
}
