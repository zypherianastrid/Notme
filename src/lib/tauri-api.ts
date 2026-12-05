import { invoke } from "@tauri-apps/api/core";

export interface AppHealth {
  status: string;
  version: string;
  dbEngine: string;
  fts5Enabled: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  icon: string | null;
  accent: string;
  theme: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkspaceInput {
  name: string;
  icon?: string | null;
  accent?: string;
  theme?: string;
}

export interface UpdateWorkspaceInput {
  id: string;
  name?: string;
  icon?: string | null;
  accent?: string;
  theme?: string;
}

export interface Page {
  id: string;
  workspaceId: string;
  parentId: string | null;
  title: string;
  icon: string | null;
  coverUrl: string | null;
  isFavorite: boolean;
  isTrashed: boolean;
  trashedAt: string | null;
  sortOrder: number;
  contentJson: string;
  plainText: string;
  createdAt: string;
  updatedAt: string;
}

export interface PageSummary {
  id: string;
  workspaceId: string;
  parentId: string | null;
  title: string;
  icon: string | null;
  isFavorite: boolean;
  isTrashed: boolean;
  trashedAt: string | null;
  sortOrder: number;
  updatedAt: string;
}

export interface CreatePageInput {
  workspaceId: string;
  parentId?: string | null;
  title: string;
  icon?: string | null;
  contentJson?: string;
  plainText?: string;
}

export interface UpdatePageInput {
  id: string;
  title?: string;
  icon?: string | null;
  coverUrl?: string | null;
  isFavorite?: boolean;
  contentJson?: string;
  plainText?: string;
}

export interface Block {
  id: string;
  pageId: string;
  parentBlockId: string | null;
  blockType: string;
  contentJson: string;
  plainText: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertBlockInput {
  id?: string | null;
  parentBlockId?: string | null;
  blockType: string;
  contentJson: string;
  plainText: string;
  sortOrder: number;
}

export interface PageLink {
  id: string;
  workspaceId: string;
  sourcePageId: string;
  targetPageId: string;
  sourceBlockId: string | null;
  linkText: string;
  createdAt: string;
}

export interface BacklinkInfo {
  linkId: string;
  sourcePageId: string;
  sourceTitle: string;
  sourceIcon: string | null;
  linkText: string;
  updatedAt: string;
}

export interface SyncLinkTarget {
  targetPageId: string;
  sourceBlockId?: string | null;
  linkText: string;
}

export interface DatabaseDef {
  id: string;
  workspaceId: string;
  pageId: string | null;
  title: string;
  schemaJson: string;
  viewsJson: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateDatabaseInput {
  workspaceId: string;
  pageId?: string | null;
  title: string;
  schemaJson?: string;
  viewsJson?: string;
}

export interface UpdateDatabaseInput {
  id: string;
  title?: string;
  schemaJson?: string;
  viewsJson?: string;
}

export interface DatabaseRow {
  id: string;
  databaseId: string;
  pageId: string | null;
  propertiesJson: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertDatabaseRowInput {
  id?: string | null;
  databaseId: string;
  pageId?: string | null;
  propertiesJson: string;
  sortOrder?: number | null;
}

export interface Snapshot {
  id: string;
  pageId: string;
  title: string;
  contentJson: string;
  plainText: string;
  summary: string;
  createdAt: string;
}

export interface CreateSnapshotInput {
  pageId: string;
  summary?: string;
}

export interface Tag {
  id: string;
  workspaceId: string;
  name: string;
  color: string;
  createdAt: string;
}

export interface CreateTagInput {
  workspaceId: string;
  name: string;
  color?: string;
}

export interface SearchHit {
  entityType: string;
  entityId: string;
  pageId: string;
  title: string;
  snippet: string;
  score: number;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

async function callCommand<T>(
  cmd: string,
  args?: Record<string, unknown>,
  webFallback?: () => T | Promise<T>
): Promise<T> {
  if (!isTauriRuntime() && webFallback) {
    return webFallback();
  }
  return invoke<T>(cmd, args);
}

const previewNow = () => new Date().toISOString();

const previewWorkspaces: Workspace[] = [
  {
    id: "ws-personal",
    name: "Personal",
    icon: "N",
    accent: "indigo",
    theme: "light",
    createdAt: previewNow(),
    updatedAt: previewNow(),
  },
];

const previewLinks: PageLink[] = [];
const previewDatabases: DatabaseDef[] = [];
const previewDatabaseRows: DatabaseRow[] = [];
const previewTags: Tag[] = [
  { id: "tag-roadmap", workspaceId: "ws-personal", name: "Roadmap", color: "#4F46E5", createdAt: previewNow() },
  { id: "tag-riset", workspaceId: "ws-personal", name: "Riset", color: "#0F766E", createdAt: previewNow() },
  { id: "tag-penting", workspaceId: "ws-personal", name: "Penting", color: "#BE185D", createdAt: previewNow() },
];
const previewPageTagMap = new Map<string, string[]>([
  ["page-roadmap", ["tag-roadmap", "tag-penting"]],
  ["page-design", ["tag-riset"]],
]);
const previewSnapshots: Snapshot[] = [
  {
    id: "snap-roadmap-initial",
    pageId: "page-roadmap",
    title: "Product Roadmap Q1",
    contentJson: JSON.stringify({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "Ship a prototype before launch." }],
        },
      ],
    }),
    plainText: "Ship a prototype before launch.",
    summary: "Auto-save · draf awal",
    createdAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
  },
];

const previewPages: Page[] = [
  {
    id: "page-roadmap",
    workspaceId: "ws-personal",
    parentId: null,
    title: "Product Roadmap Q1",
    icon: "file-text",
    coverUrl: null,
    isFavorite: true,
    isTrashed: false,
    trashedAt: null,
    sortOrder: 0,
    contentJson: "{}",
    plainText: "Ship a local-first workspace that feels instant. See [[Design System]] and [[Sprint Board]] for details.",
    createdAt: previewNow(),
    updatedAt: previewNow(),
  },
  {
    id: "page-projects",
    workspaceId: "ws-personal",
    parentId: null,
    title: "Projects",
    icon: "folder",
    coverUrl: null,
    isFavorite: false,
    isTrashed: false,
    trashedAt: null,
    sortOrder: 1,
    contentJson: "{}",
    plainText: "Daftar proyek aktif Notme workspace.",
    createdAt: previewNow(),
    updatedAt: previewNow(),
  },
  {
    id: "page-launch",
    workspaceId: "ws-personal",
    parentId: "page-projects",
    title: "Notme Launch",
    icon: "file-text",
    coverUrl: null,
    isFavorite: false,
    isTrashed: false,
    trashedAt: null,
    sortOrder: 0,
    contentJson: "{}",
    plainText: "Checklist peluncuran Notme lokal-pertama berbasis Tauri v2 + Rust.",
    createdAt: previewNow(),
    updatedAt: previewNow(),
  },
  {
    id: "page-design",
    workspaceId: "ws-personal",
    parentId: "page-projects",
    title: "Design System",
    icon: "file-text",
    coverUrl: null,
    isFavorite: true,
    isTrashed: false,
    trashedAt: null,
    sortOrder: 1,
    contentJson: "{}",
    plainText: "Token warna, tipografi, dan komponen Notme UI.",
    createdAt: previewNow(),
    updatedAt: previewNow(),
  },
  {
    id: "page-sprint",
    workspaceId: "ws-personal",
    parentId: null,
    title: "Sprint Board",
    icon: "star",
    coverUrl: null,
    isFavorite: true,
    isTrashed: false,
    trashedAt: null,
    sortOrder: 2,
    contentJson: "{}",
    plainText: "Sprint board dan pelacakan tugas mingguan.",
    createdAt: previewNow(),
    updatedAt: previewNow(),
  },
];

export const tauriApi = {
  appHealth: () =>
    callCommand<AppHealth>("app_health", undefined, () => ({
      status: "ok",
      version: "0.1.0",
      dbEngine: "SQLite WAL (Preview)",
      fts5Enabled: true,
    })),

  // Workspaces
  listWorkspaces: () =>
    callCommand<Workspace[]>("list_workspaces", undefined, () => [...previewWorkspaces]),

  createWorkspace: (input: CreateWorkspaceInput) =>
    callCommand<Workspace>("create_workspace", { input }, () => {
      const ws: Workspace = {
        id: crypto.randomUUID(),
        name: input.name,
        icon: input.icon ?? null,
        accent: input.accent ?? "indigo",
        theme: input.theme ?? "light",
        createdAt: previewNow(),
        updatedAt: previewNow(),
      };
      previewWorkspaces.push(ws);
      return ws;
    }),

  updateWorkspace: (input: UpdateWorkspaceInput) =>
    callCommand<Workspace>("update_workspace", { input }, () => {
      const existing = previewWorkspaces.find((w) => w.id === input.id) ?? previewWorkspaces[0];
      Object.assign(existing, input, { updatedAt: previewNow() });
      return existing;
    }),

  deleteWorkspace: (workspaceId: string) =>
    callCommand<void>("delete_workspace", { workspaceId }, () => {
      const idx = previewWorkspaces.findIndex((w) => w.id === workspaceId);
      if (idx >= 0) previewWorkspaces.splice(idx, 1);
    }),

  // Pages
  listPages: (workspaceId: string, includeTrashed = false) =>
    callCommand<PageSummary[]>(
      "list_pages",
      { workspaceId, includeTrashed },
      () =>
        previewPages
          .filter((p) => p.workspaceId === workspaceId && (includeTrashed || !p.isTrashed))
          .map(({ contentJson: _c, plainText: _p, coverUrl: _u, createdAt: _cr, ...summary }) => summary)
    ),

  getPage: (pageId: string) =>
    callCommand<Page>("get_page", { pageId }, () => {
      const found = previewPages.find((p) => p.id === pageId);
      if (!found) throw new Error(`Page ${pageId} not found`);
      return found;
    }),

  createPage: (input: CreatePageInput) =>
    callCommand<Page>("create_page", { input }, () => {
      const page: Page = {
        id: crypto.randomUUID(),
        workspaceId: input.workspaceId,
        parentId: input.parentId ?? null,
        title: input.title || "Untitled",
        icon: input.icon ?? null,
        coverUrl: null,
        isFavorite: false,
        isTrashed: false,
        trashedAt: null,
        sortOrder: previewPages.length,
        contentJson: input.contentJson ?? "{}",
        plainText: input.plainText ?? "",
        createdAt: previewNow(),
        updatedAt: previewNow(),
      };
      previewPages.push(page);
      return page;
    }),

  updatePage: (input: UpdatePageInput) =>
    callCommand<Page>("update_page", { input }, () => {
      const found = previewPages.find((p) => p.id === input.id);
      if (!found) throw new Error(`Page ${input.id} not found`);
      Object.assign(found, input, { updatedAt: previewNow() });
      return found;
    }),

  movePage: (pageId: string, parentId: string | null, sortOrder: number) =>
    callCommand<Page>("move_page", { pageId, parentId, sortOrder }, () => {
      const found = previewPages.find((p) => p.id === pageId);
      if (!found) throw new Error(`Page ${pageId} not found`);
      found.parentId = parentId;
      found.sortOrder = sortOrder;
      found.updatedAt = previewNow();
      return found;
    }),

  trashPage: (pageId: string) =>
    callCommand<Page>("trash_page", { pageId }, () => {
      const found = previewPages.find((p) => p.id === pageId);
      if (!found) throw new Error(`Page ${pageId} not found`);
      found.isTrashed = true;
      found.trashedAt = previewNow();
      return found;
    }),

  restorePage: (pageId: string) =>
    callCommand<Page>("restore_page", { pageId }, () => {
      const found = previewPages.find((p) => p.id === pageId);
      if (!found) throw new Error(`Page ${pageId} not found`);
      found.isTrashed = false;
      found.trashedAt = null;
      return found;
    }),

  deletePagePermanently: (pageId: string) =>
    callCommand<void>("delete_page_permanently", { pageId }, () => {
      const idx = previewPages.findIndex((p) => p.id === pageId);
      if (idx >= 0) previewPages.splice(idx, 1);
    }),

  // Blocks
  listBlocks: (pageId: string) =>
    callCommand<Block[]>("list_blocks", { pageId }, () => []),

  replacePageBlocks: (pageId: string, blocks: UpsertBlockInput[]) =>
    callCommand<Block[]>("replace_page_blocks", { pageId, blocks }, () =>
      blocks.map((b, idx) => ({
        id: b.id ?? crypto.randomUUID(),
        pageId,
        parentBlockId: b.parentBlockId ?? null,
        blockType: b.blockType,
        contentJson: b.contentJson,
        plainText: b.plainText,
        sortOrder: b.sortOrder ?? idx,
        createdAt: previewNow(),
        updatedAt: previewNow(),
      }))
    ),

  // Bi-directional Links
  syncPageLinks: (workspaceId: string, sourcePageId: string, targets: SyncLinkTarget[]) =>
    callCommand<PageLink[]>(
      "sync_page_links",
      { workspaceId, sourcePageId, targets },
      () => {
        for (let i = previewLinks.length - 1; i >= 0; i--) {
          if (previewLinks[i].sourcePageId === sourcePageId) previewLinks.splice(i, 1);
        }
        const created: PageLink[] = targets
          .filter((t) => t.targetPageId !== sourcePageId)
          .map((t) => ({
            id: crypto.randomUUID(),
            workspaceId,
            sourcePageId,
            targetPageId: t.targetPageId,
            sourceBlockId: t.sourceBlockId ?? null,
            linkText: t.linkText,
            createdAt: previewNow(),
          }));
        previewLinks.push(...created);
        return created;
      }
    ),

  getBacklinks: (targetPageId: string) =>
    callCommand<BacklinkInfo[]>("get_backlinks", { targetPageId }, () =>
      previewLinks
        .filter((l) => l.targetPageId === targetPageId)
        .map((l) => {
          const src = previewPages.find((p) => p.id === l.sourcePageId);
          return {
            linkId: l.id,
            sourcePageId: l.sourcePageId,
            sourceTitle: src?.title ?? "Untitled",
            sourceIcon: src?.icon ?? null,
            linkText: l.linkText,
            updatedAt: src?.updatedAt ?? l.createdAt,
          };
        })
    ),

  listWorkspaceLinks: (workspaceId: string) =>
    callCommand<PageLink[]>("list_workspace_links", { workspaceId }, () =>
      previewLinks.filter((l) => l.workspaceId === workspaceId)
    ),

  // Databases
  listDatabases: (workspaceId: string) =>
    callCommand<DatabaseDef[]>("list_databases", { workspaceId }, () =>
      previewDatabases.filter((d) => d.workspaceId === workspaceId)
    ),

  getDatabase: (databaseId: string) =>
    callCommand<DatabaseDef>("get_database", { databaseId }, () => {
      const found = previewDatabases.find((d) => d.id === databaseId);
      if (!found) throw new Error(`Database ${databaseId} not found`);
      return found;
    }),

  createDatabase: (input: CreateDatabaseInput) =>
    callCommand<DatabaseDef>("create_database", { input }, () => {
      const db: DatabaseDef = {
        id: crypto.randomUUID(),
        workspaceId: input.workspaceId,
        pageId: input.pageId ?? null,
        title: input.title,
        schemaJson: input.schemaJson ?? "[]",
        viewsJson: input.viewsJson ?? "[]",
        createdAt: previewNow(),
        updatedAt: previewNow(),
      };
      previewDatabases.push(db);
      return db;
    }),

  updateDatabase: (input: UpdateDatabaseInput) =>
    callCommand<DatabaseDef>("update_database", { input }, () => {
      const found = previewDatabases.find((d) => d.id === input.id);
      if (!found) throw new Error(`Database ${input.id} not found`);
      Object.assign(found, input, { updatedAt: previewNow() });
      return found;
    }),

  listDatabaseRows: (databaseId: string) =>
    callCommand<DatabaseRow[]>("list_database_rows", { databaseId }, () =>
      previewDatabaseRows
        .filter((r) => r.databaseId === databaseId)
        .sort((a, b) => a.sortOrder - b.sortOrder)
    ),

  upsertDatabaseRow: (input: UpsertDatabaseRowInput) =>
    callCommand<DatabaseRow>("upsert_database_row", { input }, () => {
      if (input.id) {
        const existing = previewDatabaseRows.find((r) => r.id === input.id);
        if (existing) {
          existing.propertiesJson = input.propertiesJson;
          existing.pageId = input.pageId ?? existing.pageId;
          existing.sortOrder = input.sortOrder ?? existing.sortOrder;
          existing.updatedAt = previewNow();
          return existing;
        }
      }
      const row: DatabaseRow = {
        id: input.id ?? crypto.randomUUID(),
        databaseId: input.databaseId,
        pageId: input.pageId ?? null,
        propertiesJson: input.propertiesJson,
        sortOrder: input.sortOrder ?? previewDatabaseRows.length,
        createdAt: previewNow(),
        updatedAt: previewNow(),
      };
      previewDatabaseRows.push(row);
      return row;
    }),

  deleteDatabaseRow: (rowId: string) =>
    callCommand<void>("delete_database_row", { rowId }, () => {
      const idx = previewDatabaseRows.findIndex((r) => r.id === rowId);
      if (idx >= 0) previewDatabaseRows.splice(idx, 1);
    }),

  // Snapshots
  listSnapshots: (pageId: string) =>
    callCommand<Snapshot[]>("list_snapshots", { pageId }, () =>
      previewSnapshots
        .filter((s) => s.pageId === pageId)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    ),

  createSnapshot: (input: CreateSnapshotInput) =>
    callCommand<Snapshot>("create_snapshot", { input }, () => {
      const page = previewPages.find((p) => p.id === input.pageId);
      if (!page) throw new Error(`Page not found: ${input.pageId}`);
      const snap: Snapshot = {
        id: `snap-${crypto.randomUUID()}`,
        pageId: page.id,
        title: page.title,
        contentJson: page.contentJson,
        plainText: page.plainText,
        summary: input.summary ?? "Snapshot manual",
        createdAt: previewNow(),
      };
      previewSnapshots.unshift(snap);
      return snap;
    }),

  restoreSnapshot: (snapshotId: string) =>
    callCommand<Page>("restore_snapshot", { snapshotId }, () => {
      const snap = previewSnapshots.find((s) => s.id === snapshotId);
      if (!snap) throw new Error(`Snapshot not found: ${snapshotId}`);
      const page = previewPages.find((p) => p.id === snap.pageId);
      if (!page) throw new Error(`Page not found: ${snap.pageId}`);
      page.title = snap.title;
      page.contentJson = snap.contentJson;
      page.plainText = snap.plainText;
      page.updatedAt = previewNow();
      return { ...page };
    }),

  // Tags
  listTags: (workspaceId: string) =>
    callCommand<Tag[]>("list_tags", { workspaceId }, () =>
      previewTags.filter((t) => t.workspaceId === workspaceId)
    ),

  createTag: (input: CreateTagInput) =>
    callCommand<Tag>("create_tag", { input }, () => {
      const existing = previewTags.find(
        (t) =>
          t.workspaceId === input.workspaceId &&
          t.name.toLowerCase() === input.name.trim().toLowerCase()
      );
      if (existing) return existing;
      const tag: Tag = {
        id: `tag-${crypto.randomUUID()}`,
        workspaceId: input.workspaceId,
        name: input.name.trim(),
        color: input.color ?? "#4F46E5",
        createdAt: previewNow(),
      };
      previewTags.push(tag);
      return tag;
    }),

  assignPageTag: (pageId: string, tagId: string) =>
    callCommand<void>("assign_page_tag", { pageId, tagId }, () => {
      const list = previewPageTagMap.get(pageId) ?? [];
      if (!list.includes(tagId)) {
        previewPageTagMap.set(pageId, [...list, tagId]);
      }
    }),

  removePageTag: (pageId: string, tagId: string) =>
    callCommand<void>("remove_page_tag", { pageId, tagId }, () => {
      const list = previewPageTagMap.get(pageId) ?? [];
      previewPageTagMap.set(
        pageId,
        list.filter((id) => id !== tagId)
      );
    }),

  listPageTags: (pageId: string) =>
    callCommand<Tag[]>("list_page_tags", { pageId }, () => {
      const ids = previewPageTagMap.get(pageId) ?? [];
      return previewTags.filter((t) => ids.includes(t.id));
    }),

  // Search
  searchWorkspace: (workspaceId: string, query: string, limit = 25) =>
    callCommand<SearchHit[]>("search_workspace", { workspaceId, query, limit }, () =>
      previewPages
        .filter(
          (p) =>
            p.workspaceId === workspaceId &&
            !p.isTrashed &&
            (p.title.toLowerCase().includes(query.toLowerCase()) ||
              p.plainText.toLowerCase().includes(query.toLowerCase()))
        )
        .map((p) => ({
          entityType: "page",
          entityId: p.id,
          pageId: p.id,
          title: p.title,
          snippet: p.plainText.slice(0, 120),
          score: 0,
        }))
    ),
};
