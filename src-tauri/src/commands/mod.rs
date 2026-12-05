use tauri::State;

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
    pool: State<'_, DbPool>,
    page_id: String,
) -> NotmeResult<()> {
    run_db(&pool, move |conn| {
        repository::delete_page_permanently(conn, &page_id)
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
