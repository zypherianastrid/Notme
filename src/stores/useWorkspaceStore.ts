import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import { tauriApi, type PageSummary, type Workspace } from "@/lib/tauri-api";
import { applyThemeTokens, type AccentTheme, type ThemeMode } from "@/lib/theme";

export type TabKind = "page" | "graph" | "inbox" | "trash" | "collection";
export type CollectionFilter = "favorites" | "today" | "journal" | "all";
export type EditorFontFamily = "sans" | "serif" | "mono";
export type EditorScale = 100 | 110 | 120 | 135 | 150;

export interface WorkspaceTab {
  id: string;
  kind: TabKind;
  pageId: string | null;
  title: string;
  splitPageId: string | null;
  collectionFilter?: CollectionFilter;
}

interface WorkspaceState {
  workspaces: Workspace[];
  activeWorkspaceId: string | null;
  pages: PageSummary[];
  trashedPages: PageSummary[];
  expandedIds: Record<string, boolean>;

  tabs: WorkspaceTab[];
  activeTabId: string;
  history: string[];
  historyIndex: number;

  sidebarOpen: boolean;
  focusMode: boolean;
  settingsOpen: boolean;
  themeMode: ThemeMode;
  accentTheme: AccentTheme;
  editorFontFamily: EditorFontFamily;
  editorFontSize: 14 | 15 | 16 | 18;
  editorFullWidth: boolean;
  editorScale: EditorScale;
  preferredDbViews: Record<string, string>;

  setWorkspaces: (workspaces: Workspace[]) => void;
  setActiveWorkspace: (workspaceId: string) => void;
  setPages: (pages: PageSummary[], trashed: PageSummary[]) => void;
  upsertPageSummary: (page: PageSummary) => void;
  toggleExpand: (pageId: string) => void;
  setExpanded: (pageId: string, open: boolean) => void;

  openPageInTab: (pageId: string, title: string, newTab?: boolean) => void;
  openSpecialTab: (
    kind: Exclude<TabKind, "page">,
    title: string,
    collectionFilter?: CollectionFilter
  ) => void;
  selectTab: (tabId: string) => void;
  closeTab: (tabId: string) => void;
  updateTabTitleForPage: (pageId: string, title: string) => void;

  goBack: () => void;
  goForward: () => void;

  toggleSplitPane: (targetPageId?: string | null) => void;
  setSplitPage: (pageId: string | null) => void;
  closeSplitPane: () => void;

  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleFocusMode: () => void;
  setFocusMode: (enabled: boolean) => void;
  setSettingsOpen: (open: boolean) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setAccentTheme: (accent: AccentTheme) => void;
  setEditorFontFamily: (font: EditorFontFamily) => void;
  setEditorFontSize: (size: 14 | 15 | 16 | 18) => void;
  setEditorFullWidth: (fullWidth: boolean) => void;
  setEditorScale: (scale: EditorScale) => void;
  setPreferredDbView: (pageId: string, view: string) => void;
  hydrateFromSqlKv: () => Promise<void>;
}

const DEFAULT_TAB_ID = "tab-initial";
const VALID_THEMES: ThemeMode[] = ["light", "dark", "system"];
const VALID_ACCENTS: AccentTheme[] = ["indigo", "teal", "rose", "orange"];

function makeInitialTab(): WorkspaceTab {
  return {
    id: DEFAULT_TAB_ID,
    kind: "page",
    pageId: null,
    title: "Product Roadmap Q1",
    splitPageId: null,
  };
}

let kvSyncTimer: ReturnType<typeof setTimeout> | null = null;
function flushPrefsKv(getState: () => WorkspaceState) {
  if (kvSyncTimer) {
    clearTimeout(kvSyncTimer);
    kvSyncTimer = null;
  }
  const s = getState();
  const payload = {
    activeWorkspaceId: s.activeWorkspaceId,
    expandedIds: s.expandedIds,
    tabs: s.tabs,
    activeTabId: s.activeTabId,
    sidebarOpen: s.sidebarOpen,
    themeMode: s.themeMode,
    accentTheme: s.accentTheme,
    editorFontFamily: s.editorFontFamily,
    editorFontSize: s.editorFontSize,
    editorFullWidth: s.editorFullWidth,
    editorScale: s.editorScale,
    preferredDbViews: s.preferredDbViews,
  };
  void tauriApi.setKv("global", "ui_prefs", JSON.stringify(payload));
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    immer((set, get) => ({
      workspaces: [],
      activeWorkspaceId: null,
      pages: [],
      trashedPages: [],
      expandedIds: {},

      tabs: [makeInitialTab()],
      activeTabId: DEFAULT_TAB_ID,
    history: [DEFAULT_TAB_ID],
    historyIndex: 0,

    sidebarOpen: true,
    focusMode: false,
    settingsOpen: false,
    themeMode: "light",
    accentTheme: "indigo",
    editorFontFamily: "sans",
    editorFontSize: 15,
    editorFullWidth: false,
    editorScale: 120,
    preferredDbViews: {},

    setWorkspaces: (workspaces) =>
      set((state) => {
        state.workspaces = workspaces;
        const stillExists =
          state.activeWorkspaceId && workspaces.some((w) => w.id === state.activeWorkspaceId);
        if (!stillExists && workspaces.length > 0) {
          state.activeWorkspaceId = workspaces[0].id;
        }
      }),

    setActiveWorkspace: (workspaceId) =>
      set((state) => {
        if (state.activeWorkspaceId === workspaceId) return;
        state.activeWorkspaceId = workspaceId;
        state.pages = [];
        state.trashedPages = [];
        state.tabs = [makeInitialTab()];
        state.activeTabId = DEFAULT_TAB_ID;
        state.history = [DEFAULT_TAB_ID];
        state.historyIndex = 0;

        const ws = state.workspaces.find((w) => w.id === workspaceId);
        if (ws) {
          const theme = VALID_THEMES.includes(ws.theme as ThemeMode)
            ? (ws.theme as ThemeMode)
            : "light";
          const accent = VALID_ACCENTS.includes(ws.accent as AccentTheme)
            ? (ws.accent as AccentTheme)
            : "indigo";
          state.themeMode = theme;
          state.accentTheme = accent;
          if (typeof document !== "undefined") applyThemeTokens(theme, accent);
        }
      }),

    setPages: (pages, trashed) =>
      set((state) => {
        state.pages = pages;
        state.trashedPages = trashed;

        const activePageIds = new Set(pages.map((p) => p.id));
        const pageMap = new Map(pages.map((p) => [p.id, p]));

        // Prune page tabs pointing to deleted/trashed/other-workspace pages
        state.tabs = state.tabs.filter(
          (t) => t.kind !== "page" || t.pageId === null || activePageIds.has(t.pageId)
        );
        for (const tab of state.tabs) {
          if (tab.kind === "page" && tab.pageId) {
            const summary = pageMap.get(tab.pageId);
            if (summary) tab.title = summary.title;
          }
          if (tab.splitPageId && (!activePageIds.has(tab.splitPageId) || tab.splitPageId === tab.pageId)) {
            tab.splitPageId = null;
          }
        }

        if (state.tabs.length === 0) {
          state.tabs.push(makeInitialTab());
        }
        if (!state.tabs.some((t) => t.id === state.activeTabId)) {
          state.activeTabId = state.tabs[0].id;
        }

        // Bind unbound page tabs to first active page if available
        const active = state.tabs.find((t) => t.id === state.activeTabId);
        if (active && active.kind === "page" && !active.pageId && pages.length > 0) {
          active.pageId = pages[0].id;
          active.title = pages[0].title;
        }
      }),

    upsertPageSummary: (page) =>
      set((state) => {
        const targetList = page.isTrashed ? state.trashedPages : state.pages;
        const otherList = page.isTrashed ? state.pages : state.trashedPages;
        const otherIdx = otherList.findIndex((p) => p.id === page.id);
        if (otherIdx >= 0) otherList.splice(otherIdx, 1);

        const idx = targetList.findIndex((p) => p.id === page.id);
        if (idx >= 0) {
          targetList[idx] = page;
        } else {
          targetList.push(page);
        }

        if (page.isTrashed) {
          state.tabs = state.tabs.filter((t) => t.kind !== "page" || t.pageId !== page.id);
          for (const tab of state.tabs) {
            if (tab.splitPageId === page.id) {
              tab.splitPageId = null;
            }
          }
          if (state.tabs.length === 0) {
            const fallback = state.pages[0] ?? null;
            const nextTab = makeInitialTab();
            if (fallback) {
              nextTab.pageId = fallback.id;
              nextTab.title = fallback.title;
            } else {
              nextTab.title = "Halaman Baru";
            }
            state.tabs.push(nextTab);
            state.activeTabId = nextTab.id;
          } else if (!state.tabs.some((t) => t.id === state.activeTabId)) {
            state.activeTabId = state.tabs[0].id;
          }
        } else {
          for (const tab of state.tabs) {
            if (tab.pageId === page.id) {
              tab.title = page.title;
            }
          }
        }
      }),

    toggleExpand: (pageId) =>
      set((state) => {
        state.expandedIds[pageId] = !state.expandedIds[pageId];
      }),

    setExpanded: (pageId, open) =>
      set((state) => {
        state.expandedIds[pageId] = open;
      }),

    openPageInTab: (pageId, title, newTab = false) =>
      set((state) => {
        const existingTab = state.tabs.find((t) => t.kind === "page" && t.pageId === pageId);
        if (existingTab) {
          state.activeTabId = existingTab.id;
          state.history = state.history.slice(0, state.historyIndex + 1);
          state.history.push(existingTab.id);
          state.historyIndex = state.history.length - 1;
          return;
        }

        if (newTab || state.tabs.length === 0) {
          const id = `tab-${crypto.randomUUID().slice(0, 8)}`;
          state.tabs.push({
            id,
            kind: "page",
            pageId,
            title,
            splitPageId: null,
          });
          state.activeTabId = id;
          state.history = state.history.slice(0, state.historyIndex + 1);
          state.history.push(id);
          state.historyIndex = state.history.length - 1;
          return;
        }

        const current = state.tabs.find((t) => t.id === state.activeTabId);
        if (current) {
          current.kind = "page";
          current.pageId = pageId;
          current.title = title;
        }
      }),

    openSpecialTab: (kind, title, collectionFilter) =>
      set((state) => {
        const existing = state.tabs.find((t) => t.kind === kind);
        if (existing) {
          existing.title = title;
          existing.collectionFilter = collectionFilter;
          state.activeTabId = existing.id;
          return;
        }
        const id = `tab-${kind}`;
        state.tabs.push({
          id,
          kind,
          pageId: null,
          title,
          splitPageId: null,
          collectionFilter,
        });
        state.activeTabId = id;
        state.history = state.history.slice(0, state.historyIndex + 1);
        state.history.push(id);
        state.historyIndex = state.history.length - 1;
      }),

    selectTab: (tabId) =>
      set((state) => {
        if (state.activeTabId === tabId) return;
        state.activeTabId = tabId;
        state.history = state.history.slice(0, state.historyIndex + 1);
        state.history.push(tabId);
        state.historyIndex = state.history.length - 1;
      }),

    closeTab: (tabId) =>
      set((state) => {
        if (state.tabs.length <= 1) return;
        const idx = state.tabs.findIndex((t) => t.id === tabId);
        if (idx < 0) return;
        state.tabs.splice(idx, 1);
        if (state.activeTabId === tabId) {
          const nextTab = state.tabs[Math.max(0, idx - 1)];
          state.activeTabId = nextTab.id;
        }
      }),

    updateTabTitleForPage: (pageId, title) =>
      set((state) => {
        for (const tab of state.tabs) {
          if (tab.pageId === pageId) {
            tab.title = title;
          }
        }
      }),

    goBack: () =>
      set((state) => {
        if (state.historyIndex <= 0) return;
        state.historyIndex -= 1;
        const targetTabId = state.history[state.historyIndex];
        if (state.tabs.some((t) => t.id === targetTabId)) {
          state.activeTabId = targetTabId;
        }
      }),

    goForward: () =>
      set((state) => {
        if (state.historyIndex >= state.history.length - 1) return;
        state.historyIndex += 1;
        const targetTabId = state.history[state.historyIndex];
        if (state.tabs.some((t) => t.id === targetTabId)) {
          state.activeTabId = targetTabId;
        }
      }),

    toggleSplitPane: (targetPageId) =>
      set((state) => {
        const active = state.tabs.find((t) => t.id === state.activeTabId);
        if (!active) return;
        if (active.splitPageId && targetPageId === undefined) {
          active.splitPageId = null;
          return;
        }
        const candidate =
          targetPageId ?? state.pages.find((p) => p.id !== active.pageId)?.id ?? null;
        if (!candidate || candidate === active.pageId) {
          return;
        }
        active.splitPageId = candidate;
      }),

    setSplitPage: (pageId) =>
      set((state) => {
        const active = state.tabs.find((t) => t.id === state.activeTabId);
        if (!active) return;
        if (pageId && pageId === active.pageId) return;
        active.splitPageId = pageId;
      }),

    closeSplitPane: () =>
      set((state) => {
        const active = state.tabs.find((t) => t.id === state.activeTabId);
        if (active) {
          active.splitPageId = null;
        }
      }),

    toggleSidebar: () =>
      set((state) => {
        state.sidebarOpen = !state.sidebarOpen;
      }),

    setSidebarOpen: (open) =>
      set((state) => {
        state.sidebarOpen = open;
      }),

    toggleFocusMode: () =>
      set((state) => {
        state.focusMode = !state.focusMode;
      }),

    setFocusMode: (enabled) =>
      set((state) => {
        state.focusMode = enabled;
      }),

    setSettingsOpen: (open) =>
      set((state) => {
        state.settingsOpen = open;
      }),

    setThemeMode: (mode) => {
      set((state) => {
        state.themeMode = mode;
        applyThemeTokens(mode, state.accentTheme);
      });
      flushPrefsKv(get);
    },

    setAccentTheme: (accent) => {
      set((state) => {
        state.accentTheme = accent;
        applyThemeTokens(state.themeMode, accent);
      });
      flushPrefsKv(get);
    },

    setEditorFontFamily: (font) => {
      set((state) => {
        state.editorFontFamily = font;
      });
      flushPrefsKv(get);
    },

    setEditorFontSize: (size) => {
      set((state) => {
        state.editorFontSize = size;
      });
      flushPrefsKv(get);
    },

    setEditorFullWidth: (fullWidth) => {
      set((state) => {
        state.editorFullWidth = fullWidth;
      });
      flushPrefsKv(get);
    },

    setEditorScale: (scale) => {
      set((state) => {
        state.editorScale = scale;
      });
      flushPrefsKv(get);
    },

    setPreferredDbView: (pageId, view) => {
      set((state) => {
        state.preferredDbViews[pageId] = view;
      });
      flushPrefsKv(get);
    },

    hydrateFromSqlKv: async () => {
      try {
        const raw = await tauriApi.getKv("global", "ui_prefs");
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
        set((state) => {
          if (parsed.activeWorkspaceId) state.activeWorkspaceId = parsed.activeWorkspaceId;
          if (parsed.expandedIds) state.expandedIds = parsed.expandedIds;
          if (Array.isArray(parsed.tabs) && parsed.tabs.length > 0) state.tabs = parsed.tabs;
          if (parsed.activeTabId) state.activeTabId = parsed.activeTabId;
          if (typeof parsed.sidebarOpen === "boolean") state.sidebarOpen = parsed.sidebarOpen;
          if (parsed.themeMode && VALID_THEMES.includes(parsed.themeMode)) {
            state.themeMode = parsed.themeMode;
          }
          if (parsed.accentTheme && VALID_ACCENTS.includes(parsed.accentTheme)) {
            state.accentTheme = parsed.accentTheme;
          }
          if (parsed.editorFontFamily) state.editorFontFamily = parsed.editorFontFamily;
          if (parsed.editorFontSize) state.editorFontSize = parsed.editorFontSize;
          if (typeof parsed.editorFullWidth === "boolean") {
            state.editorFullWidth = parsed.editorFullWidth;
          }
          if (parsed.editorScale) state.editorScale = parsed.editorScale;
          if (parsed.preferredDbViews) state.preferredDbViews = parsed.preferredDbViews;
          if (typeof document !== "undefined") {
            applyThemeTokens(state.themeMode, state.accentTheme);
          }
        });
      } catch {
        // ignore malformed kv prefs
      }
    },
  })),
  {
    name: "notme-workspace-prefs-v1",
    storage: createJSONStorage(() => localStorage),
    partialize: (state) => ({
      activeWorkspaceId: state.activeWorkspaceId,
      expandedIds: state.expandedIds,
      tabs: state.tabs,
      activeTabId: state.activeTabId,
      sidebarOpen: state.sidebarOpen,
      themeMode: state.themeMode,
      accentTheme: state.accentTheme,
      editorFontFamily: state.editorFontFamily,
      editorFontSize: state.editorFontSize,
      editorFullWidth: state.editorFullWidth,
      editorScale: state.editorScale,
      preferredDbViews: state.preferredDbViews,
    }),
    onRehydrateStorage: () => (state) => {
      if (state && typeof document !== "undefined") {
        applyThemeTokens(state.themeMode, state.accentTheme);
      }
    },
  }
  )
);
