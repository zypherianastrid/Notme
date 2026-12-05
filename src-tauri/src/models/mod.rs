use serde::{Deserialize, Serialize};

/// Three-state patch wrapper for nullable fields:
/// omitted JSON property -> `Unchanged`, explicit `null` -> `Clear`, value -> `Set(T)`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub enum PatchField<T> {
    #[default]
    Unchanged,
    Clear,
    Set(T),
}

impl<'de, T> Deserialize<'de> for PatchField<T>
where
    T: Deserialize<'de>,
{
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        Ok(match Option::<T>::deserialize(deserializer)? {
            Some(val) => PatchField::Set(val),
            None => PatchField::Clear,
        })
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppHealth {
    pub status: String,
    pub version: String,
    pub db_engine: String,
    pub fts5_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Workspace {
    pub id: String,
    pub name: String,
    pub icon: Option<String>,
    pub accent: String,
    pub theme: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateWorkspaceInput {
    pub name: String,
    pub icon: Option<String>,
    pub accent: Option<String>,
    pub theme: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateWorkspaceInput {
    pub id: String,
    pub name: Option<String>,
    #[serde(default)]
    pub icon: PatchField<String>,
    pub accent: Option<String>,
    pub theme: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Page {
    pub id: String,
    pub workspace_id: String,
    pub parent_id: Option<String>,
    pub kind: String,
    pub title: String,
    pub icon: Option<String>,
    pub cover_url: Option<String>,
    pub is_favorite: bool,
    pub is_trashed: bool,
    pub trashed_at: Option<String>,
    pub sort_order: i64,
    pub content_json: String,
    pub plain_text: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageSummary {
    pub id: String,
    pub workspace_id: String,
    pub parent_id: Option<String>,
    pub kind: String,
    pub title: String,
    pub icon: Option<String>,
    pub is_favorite: bool,
    pub is_trashed: bool,
    pub trashed_at: Option<String>,
    pub sort_order: i64,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreatePageInput {
    pub workspace_id: String,
    pub parent_id: Option<String>,
    pub kind: Option<String>,
    pub title: String,
    pub icon: Option<String>,
    pub content_json: Option<String>,
    pub plain_text: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdatePageInput {
    pub id: String,
    pub kind: Option<String>,
    pub title: Option<String>,
    #[serde(default)]
    pub icon: PatchField<String>,
    #[serde(default)]
    pub cover_url: PatchField<String>,
    pub is_favorite: Option<bool>,
    pub content_json: Option<String>,
    pub plain_text: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Block {
    pub id: String,
    pub page_id: String,
    pub parent_block_id: Option<String>,
    pub block_type: String,
    pub content_json: String,
    pub plain_text: String,
    pub sort_order: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertBlockInput {
    pub id: Option<String>,
    pub parent_block_id: Option<String>,
    pub block_type: String,
    pub content_json: String,
    pub plain_text: String,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PageLink {
    pub id: String,
    pub workspace_id: String,
    pub source_page_id: String,
    pub target_page_id: String,
    pub source_block_id: Option<String>,
    pub link_text: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BacklinkInfo {
    pub link_id: String,
    pub source_page_id: String,
    pub source_title: String,
    pub source_icon: Option<String>,
    pub link_text: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncLinkTarget {
    pub target_page_id: String,
    pub source_block_id: Option<String>,
    pub link_text: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseDef {
    pub id: String,
    pub workspace_id: String,
    pub page_id: Option<String>,
    pub title: String,
    pub schema_json: String,
    pub views_json: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateDatabaseInput {
    pub workspace_id: String,
    pub page_id: Option<String>,
    pub title: String,
    pub schema_json: Option<String>,
    pub views_json: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDatabaseInput {
    pub id: String,
    pub title: Option<String>,
    pub schema_json: Option<String>,
    pub views_json: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseRow {
    pub id: String,
    pub database_id: String,
    pub page_id: Option<String>,
    pub properties_json: String,
    pub sort_order: i64,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertDatabaseRowInput {
    pub id: Option<String>,
    pub database_id: String,
    pub page_id: Option<String>,
    pub properties_json: String,
    pub sort_order: Option<i64>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub id: String,
    pub page_id: String,
    pub title: String,
    pub content_json: String,
    pub plain_text: String,
    pub summary: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateSnapshotInput {
    pub page_id: String,
    pub summary: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Tag {
    pub id: String,
    pub workspace_id: String,
    pub name: String,
    pub color: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateTagInput {
    pub workspace_id: String,
    pub name: String,
    pub color: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SearchHit {
    pub entity_type: String,
    pub entity_id: String,
    pub page_id: String,
    pub title: String,
    pub snippet: String,
    pub score: f64,
}
