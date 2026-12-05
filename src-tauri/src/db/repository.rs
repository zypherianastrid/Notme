use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use uuid::Uuid;

use crate::error::{NotmeError, NotmeResult};
use crate::models::{
    BacklinkInfo, Block, CreateDatabaseInput, CreatePageInput, CreateSnapshotInput,
    CreateTagInput, CreateWorkspaceInput, DatabaseDef, DatabaseRow, Page, PageLink, PageSummary,
    SearchHit, Snapshot, SyncLinkTarget, Tag, UpdateDatabaseInput, UpdatePageInput,
    UpdateWorkspaceInput, UpsertBlockInput, UpsertDatabaseRowInput, Workspace,
};

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

fn map_workspace(row: &rusqlite::Row<'_>) -> rusqlite::Result<Workspace> {
    Ok(Workspace {
        id: row.get(0)?,
        name: row.get(1)?,
        icon: row.get(2)?,
        accent: row.get(3)?,
        theme: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

fn map_page(row: &rusqlite::Row<'_>) -> rusqlite::Result<Page> {
    Ok(Page {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        parent_id: row.get(2)?,
        title: row.get(3)?,
        icon: row.get(4)?,
        cover_url: row.get(5)?,
        is_favorite: row.get::<_, i64>(6)? != 0,
        is_trashed: row.get::<_, i64>(7)? != 0,
        trashed_at: row.get(8)?,
        sort_order: row.get(9)?,
        content_json: row.get(10)?,
        plain_text: row.get(11)?,
        created_at: row.get(12)?,
        updated_at: row.get(13)?,
    })
}

fn map_page_summary(row: &rusqlite::Row<'_>) -> rusqlite::Result<PageSummary> {
    Ok(PageSummary {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        parent_id: row.get(2)?,
        title: row.get(3)?,
        icon: row.get(4)?,
        is_favorite: row.get::<_, i64>(5)? != 0,
        is_trashed: row.get::<_, i64>(6)? != 0,
        trashed_at: row.get(7)?,
        sort_order: row.get(8)?,
        updated_at: row.get(9)?,
    })
}

fn map_block(row: &rusqlite::Row<'_>) -> rusqlite::Result<Block> {
    Ok(Block {
        id: row.get(0)?,
        page_id: row.get(1)?,
        parent_block_id: row.get(2)?,
        block_type: row.get(3)?,
        content_json: row.get(4)?,
        plain_text: row.get(5)?,
        sort_order: row.get(6)?,
        created_at: row.get(7)?,
        updated_at: row.get(8)?,
    })
}

fn map_database(row: &rusqlite::Row<'_>) -> rusqlite::Result<DatabaseDef> {
    Ok(DatabaseDef {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        page_id: row.get(2)?,
        title: row.get(3)?,
        schema_json: row.get(4)?,
        views_json: row.get(5)?,
        created_at: row.get(6)?,
        updated_at: row.get(7)?,
    })
}

fn map_database_row(row: &rusqlite::Row<'_>) -> rusqlite::Result<DatabaseRow> {
    Ok(DatabaseRow {
        id: row.get(0)?,
        database_id: row.get(1)?,
        page_id: row.get(2)?,
        properties_json: row.get(3)?,
        sort_order: row.get(4)?,
        created_at: row.get(5)?,
        updated_at: row.get(6)?,
    })
}

fn map_snapshot(row: &rusqlite::Row<'_>) -> rusqlite::Result<Snapshot> {
    Ok(Snapshot {
        id: row.get(0)?,
        page_id: row.get(1)?,
        title: row.get(2)?,
        content_json: row.get(3)?,
        plain_text: row.get(4)?,
        summary: row.get(5)?,
        created_at: row.get(6)?,
    })
}

fn map_tag(row: &rusqlite::Row<'_>) -> rusqlite::Result<Tag> {
    Ok(Tag {
        id: row.get(0)?,
        workspace_id: row.get(1)?,
        name: row.get(2)?,
        color: row.get(3)?,
        created_at: row.get(4)?,
    })
}

fn reindex_page_fts(conn: &Connection, page: &Page) -> NotmeResult<()> {
    conn.execute(
        "DELETE FROM search_index WHERE entity_type = 'page' AND entity_id = ?1",
        params![page.id],
    )?;
    if !page.is_trashed {
        conn.execute(
            "INSERT INTO search_index (entity_type, entity_id, workspace_id, page_id, title, body)
             VALUES ('page', ?1, ?2, ?1, ?3, ?4)",
            params![page.id, page.workspace_id, page.title, page.plain_text],
        )?;
    }
    Ok(())
}

// --- Workspaces ---

pub fn list_workspaces(conn: &Connection) -> NotmeResult<Vec<Workspace>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, icon, accent, theme, created_at, updated_at
         FROM workspaces ORDER BY created_at ASC",
    )?;
    let items = stmt
        .query_map([], map_workspace)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

pub fn create_workspace(conn: &Connection, input: CreateWorkspaceInput) -> NotmeResult<Workspace> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(NotmeError::InvalidInput(
            "Workspace name cannot be empty".to_string(),
        ));
    }
    let id = Uuid::new_v4().to_string();
    let now = now_iso();
    let accent = input.accent.unwrap_or_else(|| "indigo".to_string());
    let theme = input.theme.unwrap_or_else(|| "light".to_string());

    conn.execute(
        "INSERT INTO workspaces (id, name, icon, accent, theme, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![id, name, input.icon, accent, theme, now, now],
    )?;

    conn.query_row(
        "SELECT id, name, icon, accent, theme, created_at, updated_at FROM workspaces WHERE id = ?1",
        params![id],
        map_workspace,
    )
    .map_err(NotmeError::from)
}

pub fn update_workspace(conn: &Connection, input: UpdateWorkspaceInput) -> NotmeResult<Workspace> {
    let existing = conn
        .query_row(
            "SELECT id, name, icon, accent, theme, created_at, updated_at FROM workspaces WHERE id = ?1",
            params![input.id],
            map_workspace,
        )
        .optional()?
        .ok_or_else(|| NotmeError::NotFound(format!("Workspace {}", input.id)))?;

    let name = input.name.unwrap_or(existing.name);
    let icon = input.icon.or(existing.icon);
    let accent = input.accent.unwrap_or(existing.accent);
    let theme = input.theme.unwrap_or(existing.theme);
    let now = now_iso();

    conn.execute(
        "UPDATE workspaces SET name = ?1, icon = ?2, accent = ?3, theme = ?4, updated_at = ?5 WHERE id = ?6",
        params![name, icon, accent, theme, now, existing.id],
    )?;

    conn.query_row(
        "SELECT id, name, icon, accent, theme, created_at, updated_at FROM workspaces WHERE id = ?1",
        params![existing.id],
        map_workspace,
    )
    .map_err(NotmeError::from)
}

pub fn delete_workspace(conn: &Connection, workspace_id: &str) -> NotmeResult<()> {
    conn.execute(
        "DELETE FROM search_index WHERE workspace_id = ?1",
        params![workspace_id],
    )?;
    let affected = conn.execute("DELETE FROM workspaces WHERE id = ?1", params![workspace_id])?;
    if affected == 0 {
        return Err(NotmeError::NotFound(format!("Workspace {workspace_id}")));
    }
    Ok(())
}

// --- Pages ---

pub fn list_pages(
    conn: &Connection,
    workspace_id: &str,
    include_trashed: bool,
) -> NotmeResult<Vec<PageSummary>> {
    let sql = if include_trashed {
        "SELECT id, workspace_id, parent_id, title, icon, is_favorite, is_trashed, trashed_at, sort_order, updated_at
         FROM pages WHERE workspace_id = ?1 ORDER BY sort_order ASC, created_at ASC"
    } else {
        "SELECT id, workspace_id, parent_id, title, icon, is_favorite, is_trashed, trashed_at, sort_order, updated_at
         FROM pages WHERE workspace_id = ?1 AND is_trashed = 0 ORDER BY sort_order ASC, created_at ASC"
    };
    let mut stmt = conn.prepare(sql)?;
    let items = stmt
        .query_map(params![workspace_id], map_page_summary)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

pub fn get_page(conn: &Connection, page_id: &str) -> NotmeResult<Page> {
    conn.query_row(
        "SELECT id, workspace_id, parent_id, title, icon, cover_url, is_favorite, is_trashed, trashed_at, sort_order, content_json, plain_text, created_at, updated_at
         FROM pages WHERE id = ?1",
        params![page_id],
        map_page,
    )
    .optional()?
    .ok_or_else(|| NotmeError::NotFound(format!("Page {page_id}")))
}

pub fn create_page(conn: &Connection, input: CreatePageInput) -> NotmeResult<Page> {
    let id = Uuid::new_v4().to_string();
    let now = now_iso();
    let title = if input.title.trim().is_empty() {
        "Untitled".to_string()
    } else {
        input.title
    };
    let content_json = input.content_json.unwrap_or_else(|| "{}".to_string());
    let plain_text = input.plain_text.unwrap_or_default();

    let next_order: i64 = conn.query_row(
        "SELECT COALESCE(MAX(sort_order) + 1, 0) FROM pages WHERE workspace_id = ?1 AND parent_id IS ?2",
        params![input.workspace_id, input.parent_id],
        |row| row.get(0),
    )?;

    conn.execute(
        "INSERT INTO pages (id, workspace_id, parent_id, title, icon, is_favorite, is_trashed, sort_order, content_json, plain_text, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, 0, 0, ?6, ?7, ?8, ?9, ?10)",
        params![
            id,
            input.workspace_id,
            input.parent_id,
            title,
            input.icon,
            next_order,
            content_json,
            plain_text,
            now,
            now
        ],
    )?;

    let page = get_page(conn, &id)?;
    reindex_page_fts(conn, &page)?;
    Ok(page)
}

pub fn update_page(conn: &Connection, input: UpdatePageInput) -> NotmeResult<Page> {
    let existing = get_page(conn, &input.id)?;
    let title = input.title.unwrap_or(existing.title);
    let icon = input.icon.or(existing.icon);
    let cover_url = input.cover_url.or(existing.cover_url);
    let is_favorite = input.is_favorite.unwrap_or(existing.is_favorite);
    let content_json = input.content_json.unwrap_or(existing.content_json);
    let plain_text = input.plain_text.unwrap_or(existing.plain_text);
    let now = now_iso();

    conn.execute(
        "UPDATE pages
         SET title = ?1, icon = ?2, cover_url = ?3, is_favorite = ?4, content_json = ?5, plain_text = ?6, updated_at = ?7
         WHERE id = ?8",
        params![
            title,
            icon,
            cover_url,
            if is_favorite { 1 } else { 0 },
            content_json,
            plain_text,
            now,
            existing.id
        ],
    )?;

    let updated = get_page(conn, &existing.id)?;
    reindex_page_fts(conn, &updated)?;
    Ok(updated)
}

pub fn move_page(
    conn: &Connection,
    page_id: &str,
    parent_id: Option<String>,
    sort_order: i64,
) -> NotmeResult<Page> {
    if parent_id.as_deref() == Some(page_id) {
        return Err(NotmeError::InvalidInput(
            "A page cannot be its own parent".to_string(),
        ));
    }
    let now = now_iso();
    let affected = conn.execute(
        "UPDATE pages SET parent_id = ?1, sort_order = ?2, updated_at = ?3 WHERE id = ?4",
        params![parent_id, sort_order, now, page_id],
    )?;
    if affected == 0 {
        return Err(NotmeError::NotFound(format!("Page {page_id}")));
    }
    get_page(conn, page_id)
}

pub fn trash_page(conn: &Connection, page_id: &str) -> NotmeResult<Page> {
    let now = now_iso();
    let affected = conn.execute(
        "UPDATE pages SET is_trashed = 1, trashed_at = ?1, updated_at = ?1 WHERE id = ?2",
        params![now, page_id],
    )?;
    if affected == 0 {
        return Err(NotmeError::NotFound(format!("Page {page_id}")));
    }
    let page = get_page(conn, page_id)?;
    reindex_page_fts(conn, &page)?;
    Ok(page)
}

pub fn restore_page(conn: &Connection, page_id: &str) -> NotmeResult<Page> {
    let now = now_iso();
    let affected = conn.execute(
        "UPDATE pages SET is_trashed = 0, trashed_at = NULL, updated_at = ?1 WHERE id = ?2",
        params![now, page_id],
    )?;
    if affected == 0 {
        return Err(NotmeError::NotFound(format!("Page {page_id}")));
    }
    let page = get_page(conn, page_id)?;
    reindex_page_fts(conn, &page)?;
    Ok(page)
}

pub fn delete_page_permanently(conn: &Connection, page_id: &str) -> NotmeResult<()> {
    conn.execute(
        "DELETE FROM search_index WHERE page_id = ?1",
        params![page_id],
    )?;
    let affected = conn.execute("DELETE FROM pages WHERE id = ?1", params![page_id])?;
    if affected == 0 {
        return Err(NotmeError::NotFound(format!("Page {page_id}")));
    }
    Ok(())
}

// --- Blocks ---

pub fn list_blocks(conn: &Connection, page_id: &str) -> NotmeResult<Vec<Block>> {
    let mut stmt = conn.prepare(
        "SELECT id, page_id, parent_block_id, block_type, content_json, plain_text, sort_order, created_at, updated_at
         FROM blocks WHERE page_id = ?1 ORDER BY sort_order ASC",
    )?;
    let items = stmt
        .query_map(params![page_id], map_block)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

pub fn replace_page_blocks(
    conn: &mut Connection,
    page_id: &str,
    blocks: Vec<UpsertBlockInput>,
) -> NotmeResult<Vec<Block>> {
    let page = get_page(conn, page_id)?;
    let now = now_iso();
    let tx = conn.transaction()?;

    tx.execute("DELETE FROM blocks WHERE page_id = ?1", params![page_id])?;
    tx.execute(
        "DELETE FROM search_index WHERE entity_type = 'block' AND page_id = ?1",
        params![page_id],
    )?;

    for item in blocks {
        let block_id = item.id.unwrap_or_else(|| Uuid::new_v4().to_string());
        tx.execute(
            "INSERT INTO blocks (id, page_id, parent_block_id, block_type, content_json, plain_text, sort_order, created_at, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
            params![
                block_id,
                page_id,
                item.parent_block_id,
                item.block_type,
                item.content_json,
                item.plain_text,
                item.sort_order,
                now,
                now
            ],
        )?;
        if !page.is_trashed && !item.plain_text.trim().is_empty() {
            tx.execute(
                "INSERT INTO search_index (entity_type, entity_id, workspace_id, page_id, title, body)
                 VALUES ('block', ?1, ?2, ?3, ?4, ?5)",
                params![block_id, page.workspace_id, page_id, page.title, item.plain_text],
            )?;
        }
    }

    tx.commit()?;
    list_blocks(conn, page_id)
}

// --- Bi-directional Links ---

pub fn sync_page_links(
    conn: &mut Connection,
    workspace_id: &str,
    source_page_id: &str,
    targets: Vec<SyncLinkTarget>,
) -> NotmeResult<Vec<PageLink>> {
    let now = now_iso();
    let tx = conn.transaction()?;
    tx.execute(
        "DELETE FROM links WHERE source_page_id = ?1",
        params![source_page_id],
    )?;

    let mut created = Vec::with_capacity(targets.len());
    for target in targets {
        if target.target_page_id == source_page_id {
            continue;
        }
        let id = Uuid::new_v4().to_string();
        tx.execute(
            "INSERT OR IGNORE INTO links (id, workspace_id, source_page_id, target_page_id, source_block_id, link_text, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
            params![
                id,
                workspace_id,
                source_page_id,
                target.target_page_id,
                target.source_block_id,
                target.link_text,
                now
            ],
        )?;
        created.push(PageLink {
            id,
            workspace_id: workspace_id.to_string(),
            source_page_id: source_page_id.to_string(),
            target_page_id: target.target_page_id,
            source_block_id: target.source_block_id,
            link_text: target.link_text,
            created_at: now.clone(),
        });
    }

    tx.commit()?;
    Ok(created)
}

pub fn get_backlinks(conn: &Connection, target_page_id: &str) -> NotmeResult<Vec<BacklinkInfo>> {
    let mut stmt = conn.prepare(
        "SELECT l.id, l.source_page_id, p.title, p.icon, l.link_text, p.updated_at
         FROM links l
         INNER JOIN pages p ON p.id = l.source_page_id
         WHERE l.target_page_id = ?1 AND p.is_trashed = 0
         ORDER BY p.updated_at DESC",
    )?;
    let items = stmt
        .query_map(params![target_page_id], |row| {
            Ok(BacklinkInfo {
                link_id: row.get(0)?,
                source_page_id: row.get(1)?,
                source_title: row.get(2)?,
                source_icon: row.get(3)?,
                link_text: row.get(4)?,
                updated_at: row.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

pub fn list_workspace_links(conn: &Connection, workspace_id: &str) -> NotmeResult<Vec<PageLink>> {
    let mut stmt = conn.prepare(
        "SELECT id, workspace_id, source_page_id, target_page_id, source_block_id, link_text, created_at
         FROM links WHERE workspace_id = ?1",
    )?;
    let items = stmt
        .query_map(params![workspace_id], |row| {
            Ok(PageLink {
                id: row.get(0)?,
                workspace_id: row.get(1)?,
                source_page_id: row.get(2)?,
                target_page_id: row.get(3)?,
                source_block_id: row.get(4)?,
                link_text: row.get(5)?,
                created_at: row.get(6)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

// --- Relational Databases ---

pub fn list_databases(conn: &Connection, workspace_id: &str) -> NotmeResult<Vec<DatabaseDef>> {
    let mut stmt = conn.prepare(
        "SELECT id, workspace_id, page_id, title, schema_json, views_json, created_at, updated_at
         FROM databases WHERE workspace_id = ?1 ORDER BY created_at ASC",
    )?;
    let items = stmt
        .query_map(params![workspace_id], map_database)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

pub fn get_database(conn: &Connection, database_id: &str) -> NotmeResult<DatabaseDef> {
    conn.query_row(
        "SELECT id, workspace_id, page_id, title, schema_json, views_json, created_at, updated_at
         FROM databases WHERE id = ?1",
        params![database_id],
        map_database,
    )
    .optional()?
    .ok_or_else(|| NotmeError::NotFound(format!("Database {database_id}")))
}

pub fn create_database(conn: &Connection, input: CreateDatabaseInput) -> NotmeResult<DatabaseDef> {
    let id = Uuid::new_v4().to_string();
    let now = now_iso();
    let schema_json = input.schema_json.unwrap_or_else(|| "[]".to_string());
    let views_json = input.views_json.unwrap_or_else(|| "[]".to_string());

    conn.execute(
        "INSERT INTO databases (id, workspace_id, page_id, title, schema_json, views_json, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            id,
            input.workspace_id,
            input.page_id,
            input.title,
            schema_json,
            views_json,
            now,
            now
        ],
    )?;

    get_database(conn, &id)
}

pub fn update_database(conn: &Connection, input: UpdateDatabaseInput) -> NotmeResult<DatabaseDef> {
    let existing = get_database(conn, &input.id)?;
    let title = input.title.unwrap_or(existing.title);
    let schema_json = input.schema_json.unwrap_or(existing.schema_json);
    let views_json = input.views_json.unwrap_or(existing.views_json);
    let now = now_iso();

    conn.execute(
        "UPDATE databases SET title = ?1, schema_json = ?2, views_json = ?3, updated_at = ?4 WHERE id = ?5",
        params![title, schema_json, views_json, now, existing.id],
    )?;

    get_database(conn, &existing.id)
}

pub fn list_database_rows(conn: &Connection, database_id: &str) -> NotmeResult<Vec<DatabaseRow>> {
    let mut stmt = conn.prepare(
        "SELECT id, database_id, page_id, properties_json, sort_order, created_at, updated_at
         FROM database_rows WHERE database_id = ?1 ORDER BY sort_order ASC, created_at ASC",
    )?;
    let items = stmt
        .query_map(params![database_id], map_database_row)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

pub fn upsert_database_row(
    conn: &Connection,
    input: UpsertDatabaseRowInput,
) -> NotmeResult<DatabaseRow> {
    let now = now_iso();
    if let Some(existing_id) = input.id {
        let sort_order = input.sort_order.unwrap_or(0);
        let affected = conn.execute(
            "UPDATE database_rows SET page_id = ?1, properties_json = ?2, sort_order = ?3, updated_at = ?4 WHERE id = ?5",
            params![input.page_id, input.properties_json, sort_order, now, existing_id],
        )?;
        if affected > 0 {
            return conn
                .query_row(
                    "SELECT id, database_id, page_id, properties_json, sort_order, created_at, updated_at
                     FROM database_rows WHERE id = ?1",
                    params![existing_id],
                    map_database_row,
                )
                .map_err(NotmeError::from);
        }
    }

    let id = Uuid::new_v4().to_string();
    let sort_order = match input.sort_order {
        Some(order) => order,
        None => conn.query_row(
            "SELECT COALESCE(MAX(sort_order) + 1, 0) FROM database_rows WHERE database_id = ?1",
            params![input.database_id],
            |row| row.get(0),
        )?,
    };

    conn.execute(
        "INSERT INTO database_rows (id, database_id, page_id, properties_json, sort_order, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            id,
            input.database_id,
            input.page_id,
            input.properties_json,
            sort_order,
            now,
            now
        ],
    )?;

    conn.query_row(
        "SELECT id, database_id, page_id, properties_json, sort_order, created_at, updated_at
         FROM database_rows WHERE id = ?1",
        params![id],
        map_database_row,
    )
    .map_err(NotmeError::from)
}

pub fn delete_database_row(conn: &Connection, row_id: &str) -> NotmeResult<()> {
    let affected = conn.execute("DELETE FROM database_rows WHERE id = ?1", params![row_id])?;
    if affected == 0 {
        return Err(NotmeError::NotFound(format!("DatabaseRow {row_id}")));
    }
    Ok(())
}

// --- Snapshots ---

pub fn list_snapshots(conn: &Connection, page_id: &str) -> NotmeResult<Vec<Snapshot>> {
    let mut stmt = conn.prepare(
        "SELECT id, page_id, title, content_json, plain_text, summary, created_at
         FROM snapshots WHERE page_id = ?1 ORDER BY created_at DESC",
    )?;
    let items = stmt
        .query_map(params![page_id], map_snapshot)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

pub fn create_snapshot(conn: &Connection, input: CreateSnapshotInput) -> NotmeResult<Snapshot> {
    let page = get_page(conn, &input.page_id)?;
    let id = Uuid::new_v4().to_string();
    let now = now_iso();
    let summary = input.summary.unwrap_or_else(|| "Manual snapshot".to_string());

    conn.execute(
        "INSERT INTO snapshots (id, page_id, title, content_json, plain_text, summary, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            id,
            page.id,
            page.title,
            page.content_json,
            page.plain_text,
            summary,
            now
        ],
    )?;

    conn.query_row(
        "SELECT id, page_id, title, content_json, plain_text, summary, created_at FROM snapshots WHERE id = ?1",
        params![id],
        map_snapshot,
    )
    .map_err(NotmeError::from)
}

pub fn restore_snapshot(conn: &Connection, snapshot_id: &str) -> NotmeResult<Page> {
    let snap = conn
        .query_row(
            "SELECT id, page_id, title, content_json, plain_text, summary, created_at FROM snapshots WHERE id = ?1",
            params![snapshot_id],
            map_snapshot,
        )
        .optional()?
        .ok_or_else(|| NotmeError::NotFound(format!("Snapshot {snapshot_id}")))?;

    update_page(
        conn,
        UpdatePageInput {
            id: snap.page_id,
            title: Some(snap.title),
            icon: None,
            cover_url: None,
            is_favorite: None,
            content_json: Some(snap.content_json),
            plain_text: Some(snap.plain_text),
        },
    )
}

// --- Tags ---

pub fn list_tags(conn: &Connection, workspace_id: &str) -> NotmeResult<Vec<Tag>> {
    let mut stmt = conn.prepare(
        "SELECT id, workspace_id, name, color, created_at FROM tags WHERE workspace_id = ?1 ORDER BY name ASC",
    )?;
    let items = stmt
        .query_map(params![workspace_id], map_tag)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

pub fn create_tag(conn: &Connection, input: CreateTagInput) -> NotmeResult<Tag> {
    let name = input.name.trim();
    if name.is_empty() {
        return Err(NotmeError::InvalidInput("Tag name cannot be empty".to_string()));
    }
    let id = Uuid::new_v4().to_string();
    let now = now_iso();
    let color = input.color.unwrap_or_else(|| "indigo".to_string());

    conn.execute(
        "INSERT OR IGNORE INTO tags (id, workspace_id, name, color, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![id, input.workspace_id, name, color, now],
    )?;

    conn.query_row(
        "SELECT id, workspace_id, name, color, created_at FROM tags WHERE workspace_id = ?1 AND name = ?2",
        params![input.workspace_id, name],
        map_tag,
    )
    .map_err(NotmeError::from)
}

pub fn assign_page_tag(conn: &Connection, page_id: &str, tag_id: &str) -> NotmeResult<()> {
    conn.execute(
        "INSERT OR IGNORE INTO page_tags (page_id, tag_id) VALUES (?1, ?2)",
        params![page_id, tag_id],
    )?;
    Ok(())
}

pub fn remove_page_tag(conn: &Connection, page_id: &str, tag_id: &str) -> NotmeResult<()> {
    conn.execute(
        "DELETE FROM page_tags WHERE page_id = ?1 AND tag_id = ?2",
        params![page_id, tag_id],
    )?;
    Ok(())
}

pub fn list_page_tags(conn: &Connection, page_id: &str) -> NotmeResult<Vec<Tag>> {
    let mut stmt = conn.prepare(
        "SELECT t.id, t.workspace_id, t.name, t.color, t.created_at
         FROM tags t
         INNER JOIN page_tags pt ON pt.tag_id = t.id
         WHERE pt.page_id = ?1
         ORDER BY t.name ASC",
    )?;
    let items = stmt
        .query_map(params![page_id], map_tag)?
        .collect::<Result<Vec<_>, _>>()?;
    Ok(items)
}

// --- FTS5 Full-Text Search ---

fn build_fts_query(raw: &str) -> Option<String> {
    let tokens: Vec<String> = raw
        .split_whitespace()
        .map(|part| {
            part.chars()
                .filter(|c| c.is_alphanumeric() || *c == '_' || *c == '-')
                .collect::<String>()
        })
        .filter(|t| !t.is_empty())
        .map(|t| format!("\"{}\"*", t.replace('"', "")))
        .collect();

    if tokens.is_empty() {
        None
    } else {
        Some(tokens.join(" "))
    }
}

pub fn search_workspace(
    conn: &Connection,
    workspace_id: &str,
    query: &str,
    limit: i64,
) -> NotmeResult<Vec<SearchHit>> {
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(Vec::new());
    }
    let max_rows = limit.clamp(1, 100);

    if let Some(fts_query) = build_fts_query(trimmed) {
        let mut stmt = conn.prepare(
            "SELECT entity_type, entity_id, page_id, title,
                    snippet(search_index, 5, '<mark>', '</mark>', '...', 18) AS snippet,
                    bm25(search_index, 0.0, 0.0, 0.0, 0.0, 3.0, 1.0) AS score
             FROM search_index
             WHERE workspace_id = ?1 AND search_index MATCH ?2
             ORDER BY score ASC
             LIMIT ?3",
        )?;
        let hits = stmt
            .query_map(params![workspace_id, fts_query, max_rows], |row| {
                Ok(SearchHit {
                    entity_type: row.get(0)?,
                    entity_id: row.get(1)?,
                    page_id: row.get(2)?,
                    title: row.get(3)?,
                    snippet: row.get(4)?,
                    score: row.get(5)?,
                })
            })?
            .collect::<Result<Vec<_>, _>>()?;

        if !hits.is_empty() {
            return Ok(hits);
        }
    }

    // [OPTIMASI-#3] Escape wildcard SQL LIKE (\\, %, _) dengan ESCAPE '\\' untuk pencarian aman
    let escaped = trimmed
        .to_lowercase()
        .replace('\\', "\\\\")
        .replace('%', "\\%")
        .replace('_', "\\_");
    let like_pattern = format!("%{escaped}%");
    let mut stmt = conn.prepare(
        "SELECT 'page', id, id, title, substr(plain_text, 1, 140), 0.0
         FROM pages
         WHERE workspace_id = ?1 AND is_trashed = 0
           AND (lower(title) LIKE ?2 ESCAPE '\\' OR lower(plain_text) LIKE ?2 ESCAPE '\\')
         ORDER BY updated_at DESC
         LIMIT ?3",
    )?;
    let fallback = stmt
        .query_map(params![workspace_id, like_pattern, max_rows], |row| {
            Ok(SearchHit {
                entity_type: row.get(0)?,
                entity_id: row.get(1)?,
                page_id: row.get(2)?,
                title: row.get(3)?,
                snippet: row.get(4)?,
                score: row.get(5)?,
            })
        })?
        .collect::<Result<Vec<_>, _>>()?;

    Ok(fallback)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::migrations::run_migrations;
    use crate::db::pool::DbPool;

    fn setup_pool() -> DbPool {
        let pool = DbPool::new_in_memory().expect("in-memory pool");
        {
            let mut conn = pool.acquire().expect("acquire");
            run_migrations(&mut conn).expect("migrations");
        }
        pool
    }

    #[test]
    fn migrations_are_idempotent_and_seed_default_workspace() {
        let pool = setup_pool();
        let mut conn = pool.acquire().unwrap();
        run_migrations(&mut conn).expect("second migration run should succeed");

        let workspaces = list_workspaces(&conn).unwrap();
        assert_eq!(workspaces.len(), 1);
        assert_eq!(workspaces[0].name, "Personal");

        let pages = list_pages(&conn, &workspaces[0].id, false).unwrap();
        assert!(pages.len() >= 2);
    }

    #[test]
    fn pages_hierarchy_trash_restore_and_fts5_search() {
        let pool = setup_pool();
        let conn = pool.acquire().unwrap();
        let ws = &list_workspaces(&conn).unwrap()[0];

        let parent = create_page(
            &conn,
            CreatePageInput {
                workspace_id: ws.id.clone(),
                parent_id: None,
                title: "Rust Architecture".to_string(),
                icon: Some("cpu".to_string()),
                content_json: None,
                plain_text: Some("Connection pooling and SQLite FTS5 indexing".to_string()),
            },
        )
        .unwrap();

        let child = create_page(
            &conn,
            CreatePageInput {
                workspace_id: ws.id.clone(),
                parent_id: Some(parent.id.clone()),
                title: "Tauri IPC Layer".to_string(),
                icon: None,
                content_json: None,
                plain_text: Some("Async commands bridge React and Rust".to_string()),
            },
        )
        .unwrap();
        assert_eq!(child.parent_id.as_deref(), Some(parent.id.as_str()));

        // Prefix FTS5 search finds "SQLite"
        let hits = search_workspace(&conn, &ws.id, "SQLi", 10).unwrap();
        assert!(hits.iter().any(|h| h.page_id == parent.id));

        // Trash removes from active listing & FTS5 search
        trash_page(&conn, &parent.id).unwrap();
        let active = list_pages(&conn, &ws.id, false).unwrap();
        assert!(!active.iter().any(|p| p.id == parent.id));
        let hits_after_trash = search_workspace(&conn, &ws.id, "SQLi", 10).unwrap();
        assert!(!hits_after_trash.iter().any(|h| h.page_id == parent.id));

        // Restore brings it back to active listing & FTS5
        restore_page(&conn, &parent.id).unwrap();
        let hits_after_restore = search_workspace(&conn, &ws.id, "SQLi", 10).unwrap();
        assert!(hits_after_restore.iter().any(|h| h.page_id == parent.id));
    }

    #[test]
    fn blocks_links_databases_snapshots_and_tags_work_end_to_end() {
        let pool = setup_pool();
        let mut conn = pool.acquire().unwrap();
        let ws = list_workspaces(&conn).unwrap().remove(0);

        let page_a = create_page(
            &conn,
            CreatePageInput {
                workspace_id: ws.id.clone(),
                parent_id: None,
                title: "Sprint Note".to_string(),
                icon: None,
                content_json: None,
                plain_text: Some("Initial text".to_string()),
            },
        )
        .unwrap();
        let page_b = create_page(
            &conn,
            CreatePageInput {
                workspace_id: ws.id.clone(),
                parent_id: None,
                title: "Target Spec".to_string(),
                icon: None,
                content_json: None,
                plain_text: Some("Spec details".to_string()),
            },
        )
        .unwrap();

        // Blocks + block FTS5 search
        let blocks = replace_page_blocks(
            &mut conn,
            &page_a.id,
            vec![UpsertBlockInput {
                id: None,
                parent_block_id: None,
                block_type: "paragraph".to_string(),
                content_json: r#"{"text":"Mermaid sequence diagram"}"#.to_string(),
                plain_text: "Mermaid sequence diagram".to_string(),
                sort_order: 0,
            }],
        )
        .unwrap();
        assert_eq!(blocks.len(), 1);
        let block_hits = search_workspace(&conn, &ws.id, "Mermaid", 10).unwrap();
        assert!(block_hits.iter().any(|h| h.page_id == page_a.id));

        // Bi-directional links
        sync_page_links(
            &mut conn,
            &ws.id,
            &page_a.id,
            vec![SyncLinkTarget {
                target_page_id: page_b.id.clone(),
                source_block_id: Some(blocks[0].id.clone()),
                link_text: "Target Spec".to_string(),
            }],
        )
        .unwrap();
        let backlinks = get_backlinks(&conn, &page_b.id).unwrap();
        assert_eq!(backlinks.len(), 1);
        assert_eq!(backlinks[0].source_page_id, page_a.id);

        // Snapshots & restore
        let snap = create_snapshot(
            &conn,
            CreateSnapshotInput {
                page_id: page_a.id.clone(),
                summary: Some("Before edit".to_string()),
            },
        )
        .unwrap();
        update_page(
            &conn,
            UpdatePageInput {
                id: page_a.id.clone(),
                title: Some("Edited Title".to_string()),
                icon: None,
                cover_url: None,
                is_favorite: None,
                content_json: None,
                plain_text: Some("Changed".to_string()),
            },
        )
        .unwrap();
        let restored = restore_snapshot(&conn, &snap.id).unwrap();
        assert_eq!(restored.title, "Sprint Note");
        assert_eq!(restored.plain_text, "Initial text");

        // Databases & rows
        let db = create_database(
            &conn,
            CreateDatabaseInput {
                workspace_id: ws.id.clone(),
                page_id: Some(page_a.id.clone()),
                title: "Tasks".to_string(),
                schema_json: Some(r#"[{"id":"status","type":"select"}]"#.to_string()),
                views_json: None,
            },
        )
        .unwrap();
        let row = upsert_database_row(
            &conn,
            UpsertDatabaseRowInput {
                id: None,
                database_id: db.id.clone(),
                page_id: None,
                properties_json: r#"{"status":"In Progress"}"#.to_string(),
                sort_order: None,
            },
        )
        .unwrap();
        assert_eq!(list_database_rows(&conn, &db.id).unwrap().len(), 1);
        delete_database_row(&conn, &row.id).unwrap();
        assert_eq!(list_database_rows(&conn, &db.id).unwrap().len(), 0);

        // Tags
        let tag = create_tag(
            &conn,
            CreateTagInput {
                workspace_id: ws.id.clone(),
                name: "Engineering".to_string(),
                color: Some("teal".to_string()),
            },
        )
        .unwrap();
        assign_page_tag(&conn, &page_a.id, &tag.id).unwrap();
        assert_eq!(list_page_tags(&conn, &page_a.id).unwrap().len(), 1);
        remove_page_tag(&conn, &page_a.id, &tag.id).unwrap();
        assert_eq!(list_page_tags(&conn, &page_a.id).unwrap().len(), 0);
    }
}
