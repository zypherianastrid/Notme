use chrono::Utc;
use rusqlite::{params, Connection};
use uuid::Uuid;

use crate::error::NotmeResult;

struct Migration {
    version: i64,
    name: &'static str,
    sql: &'static str,
}

const MIGRATIONS: &[Migration] = &[
    Migration {
        version: 1,
        name: "001_initial_schema",
        sql: r#"
        CREATE TABLE IF NOT EXISTS workspaces (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            icon TEXT,
            accent TEXT NOT NULL DEFAULT 'indigo',
            theme TEXT NOT NULL DEFAULT 'light',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS pages (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
            parent_id TEXT REFERENCES pages(id) ON DELETE SET NULL,
            title TEXT NOT NULL,
            icon TEXT,
            cover_url TEXT,
            is_favorite INTEGER NOT NULL DEFAULT 0,
            is_trashed INTEGER NOT NULL DEFAULT 0,
            trashed_at TEXT,
            sort_order INTEGER NOT NULL DEFAULT 0,
            content_json TEXT NOT NULL DEFAULT '{}',
            plain_text TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_pages_workspace_parent
            ON pages(workspace_id, is_trashed, parent_id, sort_order);

        CREATE TABLE IF NOT EXISTS blocks (
            id TEXT PRIMARY KEY,
            page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
            parent_block_id TEXT REFERENCES blocks(id) ON DELETE CASCADE,
            block_type TEXT NOT NULL,
            content_json TEXT NOT NULL DEFAULT '{}',
            plain_text TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_blocks_page_order
            ON blocks(page_id, sort_order);

        CREATE TABLE IF NOT EXISTS links (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
            source_page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
            target_page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
            source_block_id TEXT REFERENCES blocks(id) ON DELETE SET NULL,
            link_text TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            UNIQUE(source_page_id, target_page_id, source_block_id)
        );
        CREATE INDEX IF NOT EXISTS idx_links_target
            ON links(target_page_id);
        CREATE INDEX IF NOT EXISTS idx_links_workspace
            ON links(workspace_id);

        CREATE TABLE IF NOT EXISTS databases (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
            page_id TEXT REFERENCES pages(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            schema_json TEXT NOT NULL DEFAULT '[]',
            views_json TEXT NOT NULL DEFAULT '[]',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_databases_workspace
            ON databases(workspace_id);

        CREATE TABLE IF NOT EXISTS database_rows (
            id TEXT PRIMARY KEY,
            database_id TEXT NOT NULL REFERENCES databases(id) ON DELETE CASCADE,
            page_id TEXT REFERENCES pages(id) ON DELETE SET NULL,
            properties_json TEXT NOT NULL DEFAULT '{}',
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_database_rows_db
            ON database_rows(database_id, sort_order);

        CREATE TABLE IF NOT EXISTS snapshots (
            id TEXT PRIMARY KEY,
            page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            content_json TEXT NOT NULL,
            plain_text TEXT NOT NULL,
            summary TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_snapshots_page_created
            ON snapshots(page_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS tags (
            id TEXT PRIMARY KEY,
            workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            color TEXT NOT NULL DEFAULT 'indigo',
            created_at TEXT NOT NULL,
            UNIQUE(workspace_id, name)
        );

        CREATE TABLE IF NOT EXISTS page_tags (
            page_id TEXT NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
            tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
            PRIMARY KEY(page_id, tag_id)
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS search_index USING fts5(
            entity_type,
            entity_id UNINDEXED,
            workspace_id UNINDEXED,
            page_id UNINDEXED,
            title,
            body,
            tokenize = 'unicode61 remove_diacritics 2'
        );
    "#,
    },
    Migration {
        version: 2,
        name: "002_tahap1_kind_and_kv_store",
        sql: r#"
        ALTER TABLE pages ADD COLUMN kind TEXT NOT NULL DEFAULT 'doc';

        UPDATE pages
        SET kind = 'database'
        WHERE title = 'Sprint Board'
           OR icon = 'database'
           OR id IN (SELECT page_id FROM databases WHERE page_id IS NOT NULL);

        CREATE TABLE IF NOT EXISTS kv_store (
            scope TEXT NOT NULL,
            key TEXT NOT NULL,
            value_json TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (scope, key)
        );
    "#,
    },
];

pub fn run_migrations(conn: &mut Connection) -> NotmeResult<()> {
    conn.execute_batch(
        "CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL
        );",
    )?;

    for migration in MIGRATIONS {
        let already_applied: i64 = conn.query_row(
            "SELECT COUNT(1) FROM schema_migrations WHERE version = ?1",
            params![migration.version],
            |row| row.get(0),
        )?;

        if already_applied == 0 {
            let tx = conn.transaction()?;
            tx.execute_batch(migration.sql)?;
            tx.execute(
                "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?1, ?2, ?3)",
                params![migration.version, migration.name, Utc::now().to_rfc3339()],
            )?;
            tx.commit()?;
        }
    }

    seed_default_data(conn)?;
    Ok(())
}

fn seed_default_data(conn: &mut Connection) -> NotmeResult<()> {
    let workspace_count: i64 =
        conn.query_row("SELECT COUNT(1) FROM workspaces", [], |row| row.get(0))?;
    if workspace_count > 0 {
        return Ok(());
    }

    let now = Utc::now().to_rfc3339();
    let ws_id = Uuid::new_v4().to_string();
    let roadmap_id = Uuid::new_v4().to_string();
    let design_id = Uuid::new_v4().to_string();

    let tx = conn.transaction()?;
    tx.execute(
        "INSERT INTO workspaces (id, name, icon, accent, theme, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![ws_id, "Personal", "N", "indigo", "light", now, now],
    )?;

    let roadmap_body = "Ship a local-first workspace that feels instant. See [[Design System]] for tokens and components.";
    tx.execute(
        "INSERT INTO pages (id, workspace_id, parent_id, title, icon, is_favorite, is_trashed, sort_order, content_json, plain_text, created_at, updated_at)
         VALUES (?1, ?2, NULL, ?3, ?4, 1, 0, 0, ?5, ?6, ?7, ?8)",
        params![
            roadmap_id,
            ws_id,
            "Product Roadmap Q1",
            "file-text",
            "{}",
            roadmap_body,
            now,
            now
        ],
    )?;

    let design_body = "Design tokens for Light Mode, Dark Mode, and Accent themes.";
    tx.execute(
        "INSERT INTO pages (id, workspace_id, parent_id, title, icon, is_favorite, is_trashed, sort_order, content_json, plain_text, created_at, updated_at)
         VALUES (?1, ?2, NULL, ?3, ?4, 1, 0, 1, ?5, ?6, ?7, ?8)",
        params![
            design_id,
            ws_id,
            "Design System",
            "palette",
            "{}",
            design_body,
            now,
            now
        ],
    )?;

    tx.execute(
        "INSERT INTO links (id, workspace_id, source_page_id, target_page_id, source_block_id, link_text, created_at)
         VALUES (?1, ?2, ?3, ?4, NULL, ?5, ?6)",
        params![
            Uuid::new_v4().to_string(),
            ws_id,
            roadmap_id,
            design_id,
            "Design System",
            now
        ],
    )?;

    tx.execute(
        "INSERT INTO search_index (entity_type, entity_id, workspace_id, page_id, title, body)
         VALUES ('page', ?1, ?2, ?1, ?3, ?4)",
        params![roadmap_id, ws_id, "Product Roadmap Q1", roadmap_body],
    )?;
    tx.execute(
        "INSERT INTO search_index (entity_type, entity_id, workspace_id, page_id, title, body)
         VALUES ('page', ?1, ?2, ?1, ?3, ?4)",
        params![design_id, ws_id, "Design System", design_body],
    )?;

    tx.commit()?;
    Ok(())
}
