import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import type { PageSummary, Workspace } from "@/lib/tauri-api";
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
}

const DEFAULT_TAB_ID = "tab-initial";

export const useWorkspaceStore = create<WorkspaceState>()(
  immer((set) => ({
    workspaces: [],
    activeWorkspaceId: null,
    pages: [],
    trashedPages: [],
    expandedIds: {},

    tabs: [
      {
        id: DEFAULT_TAB_ID,
        kind: "page",
        pageId: null,
        title: "Product Roadmap Q1",
        splitPageId: null,
      },
    ],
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
        if (!state.activeWorkspaceId && workspaces.length > 0) {
          state.activeWorkspaceId = workspaces[0].id;
        }
      }),

    setActiveWorkspace: (workspaceId) =>
      set((state) => {
        state.activeWorkspaceId = workspaceId;
      }),

    setPages: (pages, trashed) =>
      set((state) => {
        state.pages = pages;
        state.trashedPages = trashed;
        // Bind initial tab to first active page if unbound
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

        for (const tab of state.tabs) {
          if (tab.pageId === page.id) {
            tab.title = page.title;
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
        const fallbackPage =
          state.pages.find((p) => p.id !== active.pageId)?.id ??
          state.pages[0]?.id ??
          active.pageId;
        active.splitPageId = targetPageId ?? fallbackPage;
      }),

    setSplitPage: (pageId) =>
      set((state) => {
        const active = state.tabs.find((t) => t.id === state.activeTabId);
        if (active) {
          active.splitPageId = pageId;
        }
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

    setThemeMode: (mode) =>
      set((state) => {
        state.themeMode = mode;
        applyThemeTokens(mode, state.accentTheme);
      }),

    setAccentTheme: (accent) =>
      set((state) => {
        state.accentTheme = accent;
        applyThemeTokens(state.themeMode, accent);
      }),

    setEditorFontFamily: (font) =>
      set((state) => {
        state.editorFontFamily = font;
      }),

    setEditorFontSize: (size) =>
      set((state) => {
        state.editorFontSize = size;
      }),

    setEditorFullWidth: (fullWidth) =>
      set((state) => {
        state.editorFullWidth = fullWidth;
      }),

    setEditorScale: (scale) =>
      set((state) => {
        state.editorScale = scale;
      }),

    setPreferredDbView: (pageId, view) =>
      set((state) => {
        state.preferredDbViews[pageId] = view;
      }),
  }))
);
