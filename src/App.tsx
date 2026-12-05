import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Columns2,
  Database,
  Eye,
  FileText,
  Inbox,
  Kanban,
  Network,
  PanelLeft,
  Trash2,
} from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeErrorBoundary,
  NotmeTitlebar,
  NotmeToaster,
  NotmeTooltip,
  NotmeTooltipProvider,
  notmeToast,
  type NotmeTitlebarTab,
} from "@/components/ui";
import { CommandPalette } from "@/features/command-palette/CommandPalette";
import { flushAllPendingEditorSaves } from "@/features/editor/flushSaves";
import { GlobalSearchModal } from "@/features/search/GlobalSearchModal";
import { WorkspaceShell } from "@/features/workspace/WorkspaceShell";
import { NotmeMotionProvider } from "@/lib/motion";
import { isTauriRuntime, tauriApi, toPageSummary } from "@/lib/tauri-api";
import { useWorkspaceStore } from "@/stores";

const DesignSystemShowcase = lazy(() =>
  import("@/features/design-system/DesignSystemShowcase").then((m) => ({
    default: m.DesignSystemShowcase,
  }))
);

const DEMO_TABS: NotmeTitlebarTab[] = [
  { id: "roadmap", title: "Product Roadmap", icon: <FileText className="h-3.5 w-3.5" aria-hidden="true" />, closable: true },
  { id: "sprint", title: "Sprint Board", icon: <Kanban className="h-3.5 w-3.5" aria-hidden="true" />, closable: true },
  { id: "graph", title: "Graph", icon: <Network className="h-3.5 w-3.5" aria-hidden="true" />, closable: true },
];

function ShowcasePreviewApp() {
  const [tabs, setTabs] = useState<NotmeTitlebarTab[]>(DEMO_TABS);
  const [activeTabId, setActiveTabId] = useState("roadmap");

  const { data: health } = useQuery({
    queryKey: ["app-health"],
    queryFn: () => tauriApi.appHealth(),
  });

  return (
    <div
      data-testid="notme-stage1-boot"
      className="flex h-full w-full flex-col overflow-hidden bg-[var(--notme-bg-app)] text-[var(--notme-text-primary)]"
    >
      <NotmeTitlebar
        tabs={tabs}
        activeTabId={activeTabId}
        onSelectTab={setActiveTabId}
        onCloseTab={(id) => setTabs((prev) => (prev.length > 1 ? prev.filter((t) => t.id !== id) : prev))}
        onNewTab={() => {
          const next = `tab-${tabs.length + 1}`;
          setTabs((prev) => [...prev, { id: next, title: `Halaman Baru ${prev.length + 1}`, closable: true }]);
          setActiveTabId(next);
        }}
        rightSlot={
          <NotmeBadge
            data-testid="backend-health-badge"
            variant="outline"
            icon={<Database className="h-3 w-3" aria-hidden="true" />}
          >
            {health ? `${health.dbEngine} · FTS5` : "Local SQLite"}
          </NotmeBadge>
        }
      />
      <main className="flex min-h-0 flex-1 overflow-hidden">
        <Suspense
          fallback={
            <div className="flex flex-1 items-center justify-center text-sm text-[var(--notme-text-muted)]">
              Memuat showcase sistem desain...
            </div>
          }
        >
          <DesignSystemShowcase />
        </Suspense>
      </main>
    </div>
  );
}

function NotmeWorkspaceApp() {
  const {
    activeWorkspaceId,
    tabs,
    activeTabId,
    history,
    historyIndex,
    focusMode,
    setWorkspaces,
    setPages,
    upsertPageSummary,
    openPageInTab,
    selectTab,
    closeTab,
    goBack,
    goForward,
    toggleSidebar,
    toggleSplitPane,
    toggleFocusMode,
    hydrateFromSqlKv,
  } = useWorkspaceStore();

  useEffect(() => {
    void hydrateFromSqlKv();
    if (!isTauriRuntime()) return;
    let unlisten: (() => void) | null = null;
    let allowingClose = false;
    void import("@tauri-apps/api/window")
      .then(({ getCurrentWindow }) =>
        getCurrentWindow().onCloseRequested(async (event) => {
          if (allowingClose) return;
          event.preventDefault();
          await flushAllPendingEditorSaves();
          allowingClose = true;
          await getCurrentWindow().close();
        })
      )
      .then((fn) => {
        unlisten = fn;
      })
      .catch(() => {
        // ignore outside desktop window context
      });
    return () => {
      unlisten?.();
    };
  }, [hydrateFromSqlKv]);

  const { data: health } = useQuery({
    queryKey: ["app-health"],
    queryFn: () => tauriApi.appHealth(),
  });
  const creatingTabRef = useRef(false);
  const lastTabCreateMsRef = useRef(0);

  const { data: workspaces } = useQuery({
    queryKey: ["workspaces"],
    queryFn: () => tauriApi.listWorkspaces(),
  });

  useEffect(() => {
    if (workspaces && workspaces.length > 0) {
      setWorkspaces(workspaces);
    }
  }, [workspaces, setWorkspaces]);

  const { data: allPages } = useQuery({
    queryKey: ["pages", activeWorkspaceId],
    queryFn: () =>
      activeWorkspaceId ? tauriApi.listPages(activeWorkspaceId, true) : Promise.resolve([]),
    enabled: Boolean(activeWorkspaceId),
  });

  useEffect(() => {
    if (allPages) {
      setPages(
        allPages.filter((p) => !p.isTrashed),
        allPages.filter((p) => p.isTrashed)
      );
    }
  }, [allPages, setPages]);

  const handleNewTab = async () => {
    const now = Date.now();
    if (!activeWorkspaceId || creatingTabRef.current || now - lastTabCreateMsRef.current < 350) {
      return;
    }
    creatingTabRef.current = true;
    lastTabCreateMsRef.current = now;
    try {
      const created = await tauriApi.createPage({
        workspaceId: activeWorkspaceId,
        title: "Halaman Baru",
        icon: "file-text",
      });
      upsertPageSummary(toPageSummary(created));
      openPageInTab(created.id, created.title, true);
    } catch (err) {
      notmeToast.error({
        title: "Gagal membuka tab halaman baru",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    } finally {
      creatingTabRef.current = false;
    }
  };

  const titlebarTabs: NotmeTitlebarTab[] = tabs.map((t) => ({
    id: t.id,
    title: t.title,
    closable: tabs.length > 1,
    icon:
      t.kind === "graph" ? (
        <Network className="h-3.5 w-3.5" aria-hidden="true" />
      ) : t.kind === "inbox" ? (
        <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
      ) : t.kind === "trash" ? (
        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
      ) : (
        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
      ),
  }));

  return (
    <div
      data-testid="notme-stage1-boot"
      className="flex h-full w-full flex-col overflow-hidden bg-[var(--notme-bg-app)] text-[var(--notme-text-primary)]"
    >
      {!focusMode && (
        <NotmeTitlebar
          tabs={titlebarTabs}
          activeTabId={activeTabId}
          onSelectTab={selectTab}
          onCloseTab={closeTab}
          onNewTab={() => void handleNewTab()}
          onBack={goBack}
          onForward={goForward}
          canGoBack={historyIndex > 0}
          canGoForward={historyIndex < history.length - 1}
          rightSlot={
            <div className="flex items-center gap-1">
              <NotmeBadge
                data-testid="backend-health-badge"
                variant="outline"
                icon={<Database className="h-3 w-3" aria-hidden="true" />}
                className="mr-1 hidden sm:inline-flex"
              >
                {health ? "Local · Offline" : "Local · Ready"}
              </NotmeBadge>

              <NotmeTooltip content="Tampilkan / Sembunyikan Sidebar">
                <NotmeButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Toggle sidebar"
                  onClick={toggleSidebar}
                >
                  <PanelLeft className="h-4 w-4" aria-hidden="true" />
                </NotmeButton>
              </NotmeTooltip>

              <NotmeTooltip content="Split-Pane (2 halaman berdampingan)">
                <NotmeButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Split pane"
                  onClick={() => toggleSplitPane()}
                >
                  <Columns2 className="h-4 w-4" aria-hidden="true" />
                </NotmeButton>
              </NotmeTooltip>

              <NotmeTooltip content="Mode Fokus">
                <NotmeButton
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Focus mode"
                  onClick={toggleFocusMode}
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                </NotmeButton>
              </NotmeTooltip>
            </div>
          }
        />
      )}

      <main className="flex min-h-0 flex-1 overflow-hidden">
        <WorkspaceShell />
      </main>
      <CommandPalette />
      <GlobalSearchModal />
    </div>
  );
}

export function App() {
  const isUiDemo =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("demo") === "ui";

  return (
    <NotmeMotionProvider>
      <NotmeTooltipProvider>
        <NotmeErrorBoundary fallbackTitle="Workspace mengalami kendala">
          {isUiDemo ? <ShowcasePreviewApp /> : <NotmeWorkspaceApp />}
        </NotmeErrorBoundary>
        <NotmeToaster />
      </NotmeTooltipProvider>
    </NotmeMotionProvider>
  );
}

export default App;
