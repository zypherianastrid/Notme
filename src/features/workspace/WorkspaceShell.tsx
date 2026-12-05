import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Database,
  Download,
  Eye,
  FolderOpen,
  Inbox,
  Keyboard,
  Monitor,
  Moon,
  Palette,
  Sun,
  Trash2,
  Type,
  X,
  ZoomIn,
} from "lucide-react";
import { Panel, PanelGroup, PanelResizeHandle, type ImperativePanelHandle } from "react-resizable-panels";
import { NotmeBadge, NotmeButton, NotmeModal, NotmeScrollArea, NotmeSkeleton, NotmeSwitch, notmeToast } from "@/components/ui";
import { PeekPageModal } from "@/features/editor/PeekPageModal";
import { tauriApi } from "@/lib/tauri-api";
import type { AccentTheme, ThemeMode } from "@/lib/theme";
import { useCommandStore, useWorkspaceStore, type EditorFontFamily, type EditorScale } from "@/stores";
import { CollectionsView } from "./CollectionsView";
import { PageView } from "./PageView";
import { Sidebar } from "./Sidebar";
import { TrashView } from "./TrashView";

const THEME_MODES: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "Terang" },
  { value: "dark", label: "Gelap" },
  { value: "system", label: "Sistem" },
];

const ACCENT_THEMES: { value: AccentTheme; label: string; hex: string }[] = [
  { value: "indigo", label: "Indigo", hex: "#4F46E5" },
  { value: "teal", label: "Teal", hex: "#0F766E" },
  { value: "rose", label: "Rose", hex: "#BE185D" },
  { value: "orange", label: "Orange", hex: "#C2410C" },
];

const EDITOR_FONTS: { value: EditorFontFamily; label: string }[] = [
  { value: "sans", label: "Sans" },
  { value: "serif", label: "Serif" },
  { value: "mono", label: "Mono" },
];

const EDITOR_SCALES: EditorScale[] = [100, 110, 120, 135, 150];

// [OPTIMASI-#5] Lazy load Graph, Canvas, dan Modal jarang dipakai untuk meringankan startup bundle
const GraphAndCanvasWorkspace = lazy(() =>
  import("@/features/graph/GraphAndCanvasWorkspace").then((m) => ({
    default: m.GraphAndCanvasWorkspace,
  }))
);
const ExportImportModal = lazy(() =>
  import("@/features/export/ExportImportModal").then((m) => ({
    default: m.ExportImportModal,
  }))
);
const TemplateGalleryModal = lazy(() =>
  import("@/features/templates/TemplateGalleryModal").then((m) => ({
    default: m.TemplateGalleryModal,
  }))
);

export function WorkspaceShell() {
  const queryClient = useQueryClient();
  const {
    activeWorkspaceId,
    pages,
    tabs,
    activeTabId,
    sidebarOpen,
    focusMode,
    settingsOpen,
    themeMode,
    accentTheme,
    setSidebarOpen,
    setFocusMode,
    setSplitPage,
    closeSplitPane,
    setSettingsOpen,
    setThemeMode,
    setAccentTheme,
    editorFontFamily,
    editorFontSize,
    editorScale,
    editorFullWidth,
    setEditorFontFamily,
    setEditorFontSize,
    setEditorScale,
    setEditorFullWidth,
    openPageInTab,
  } = useWorkspaceStore();
  const { exportImportOpen, templateGalleryOpen, setExportImportOpen } = useCommandStore();
  const { data: health } = useQuery({
    queryKey: ["app-health"],
    queryFn: () => tauriApi.appHealth(),
  });
  const [settingsTab, setSettingsTab] = useState<"appearance" | "typography" | "shortcuts" | "data">("appearance");
  const sidebarPanelRef = useRef<ImperativePanelHandle | null>(null);

  useEffect(() => {
    const panel = sidebarPanelRef.current;
    if (!panel) return;
    if (sidebarOpen && !focusMode) {
      if (panel.isCollapsed()) panel.expand();
    } else if (!panel.isCollapsed()) {
      panel.collapse();
    }
  }, [sidebarOpen, focusMode]);

  // Sync root rem scale + Ctrl + = / Ctrl + - / Ctrl + 0 shortcuts for screen Scale
  useEffect(() => {
    document.documentElement.style.fontSize = `${16 * (editorScale / 100)}px`;
  }, [editorScale]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      if (e.key === "=" || e.key === "+") {
        e.preventDefault();
        const idx = EDITOR_SCALES.indexOf(editorScale);
        if (idx < EDITOR_SCALES.length - 1) setEditorScale(EDITOR_SCALES[idx + 1]!);
      } else if (e.key === "-") {
        e.preventDefault();
        const idx = EDITOR_SCALES.indexOf(editorScale);
        if (idx > 0) setEditorScale(EDITOR_SCALES[idx - 1]!);
      } else if (e.key === "0") {
        e.preventDefault();
        setEditorScale(120);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [editorScale, setEditorScale]);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const renderMainContent = () => {
    if (!activeTab) return null;

    if (activeTab.kind === "trash") {
      return <TrashView />;
    }

    if (activeTab.kind === "collection") {
      return <CollectionsView filter={activeTab.collectionFilter} />;
    }

    if (activeTab.kind === "inbox") {
      return (
        <NotmeScrollArea className="h-full flex-1 bg-[var(--notme-bg-app)]">
          <div className="mx-auto max-w-[780px] px-14 py-10">
            <div className="mb-2 flex items-center gap-2">
              <Inbox className="h-5 w-5 text-[var(--notme-accent)]" aria-hidden="true" />
              <h1 className="m-0 text-[28px] font-semibold tracking-tight">Inbox</h1>
            </div>
            <p className="mb-6 text-sm text-[var(--notme-text-muted)]">
              Ringkasan halaman terbaru di workspace lokal Anda.
            </p>
            <div className="flex flex-col gap-2">
              {pages.map((p) => (
                <NotmeButton
                  key={p.id}
                  variant="secondary"
                  className="h-12 justify-between px-4"
                  onClick={() => openPageInTab(p.id, p.title)}
                >
                  <span className="font-medium">{p.title}</span>
                  <NotmeBadge variant="neutral">Buka</NotmeBadge>
                </NotmeButton>
              ))}
            </div>
          </div>
        </NotmeScrollArea>
      );
    }

    if (activeTab.kind === "graph") {
      return (
        <Suspense
          fallback={
            <div className="flex flex-1 flex-col gap-4 p-10">
              <NotmeSkeleton className="h-8 w-48" />
              <NotmeSkeleton variant="card" className="flex-1" />
            </div>
          }
        >
          <GraphAndCanvasWorkspace />
        </Suspense>
      );
    }

    if (activeTab.splitPageId) {
      return (
        <PanelGroup direction="horizontal" className="h-full flex-1">
          <Panel defaultSize={50} minSize={28} className="flex min-w-0">
            <PageView pageId={activeTab.pageId} paneRole="left" compact />
          </Panel>

          <PanelResizeHandle className="relative flex w-3 cursor-col-resize items-center justify-center bg-transparent">
            <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--notme-border)]" />
            <span className="relative flex h-10 w-3 items-center justify-center rounded-[7px] border border-[var(--notme-border-strong)] bg-[var(--notme-bg-elevated)]">
              <span className="h-4 w-0.5 rounded-full bg-[var(--notme-text-muted)]" />
            </span>
          </PanelResizeHandle>

          <Panel defaultSize={50} minSize={28} className="flex min-w-0">
            <PageView
              pageId={activeTab.splitPageId}
              paneRole="right"
              compact
              onCloseSplit={closeSplitPane}
              onChangeSplitPage={(id) => {
                if (id === activeTab.pageId) {
                  notmeToast.info({ title: "Pilih halaman berbeda untuk panel kanan" });
                  return;
                }
                setSplitPage(id);
              }}
            />
          </Panel>
        </PanelGroup>
      );
    }

    return <PageView pageId={activeTab.pageId} paneRole="left" />;
  };

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden">
      <PanelGroup autoSaveId="notme-workspace-sidebar-v2" direction="horizontal" className="h-full w-full">
        <Panel
          ref={sidebarPanelRef}
          id="sidebar-panel"
          order={1}
          defaultSize={14}
          minSize={9}
          maxSize={28}
          collapsible
          collapsedSize={0}
          onCollapse={() => {
            if (sidebarOpen && !focusMode) setSidebarOpen(false);
          }}
          onExpand={() => {
            if (!sidebarOpen && !focusMode) setSidebarOpen(true);
          }}
          className="min-w-0 overflow-hidden"
        >
          <Sidebar />
        </Panel>
        <PanelResizeHandle
          data-testid="sidebar-resize-handle"
          className="group relative z-20 -mx-1 flex w-2 cursor-col-resize items-center justify-center bg-transparent"
        >
          <span className="h-full w-px bg-transparent transition-colors group-hover:bg-[var(--notme-accent)] group-data-[resize-handle-active]:bg-[var(--notme-accent)]" />
        </PanelResizeHandle>

        <Panel id="main-panel" order={2} minSize={50} className="flex h-full min-h-0 min-w-0 flex-1">
          {renderMainContent()}
        </Panel>
      </PanelGroup>

      {/* Focus Mode Floating Exit Pill */}
      {focusMode && (
        <div className="fixed right-6 top-14 z-40">
          <NotmeButton
            variant="secondary"
            size="sm"
            className="rounded-full"
            leftIcon={<Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            shortcut="Esc"
            onClick={() => setFocusMode(false)}
          >
            Mode fokus
          </NotmeButton>
        </div>
      )}

      {/* Settings Modal — full solid 2-column layout matching Settings.dc.html */}
      <NotmeModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        maxWidthClassName="max-w-[760px]"
        contentClassName="p-0 overflow-hidden"
        title={undefined}
        hideCloseButton
      >
        <div
          data-testid="settings-modal"
          className="flex h-[520px] flex-col md:flex-row bg-[var(--notme-bg-elevated)]"
        >
          {/* Left Settings Navigation */}
          <div className="w-full shrink-0 border-b border-[var(--notme-border)] bg-[var(--notme-bg-sidebar)] p-4 md:w-[200px] md:border-b-0 md:border-r">
            <div className="mb-3 px-2.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
              PENGATURAN
            </div>
            <div className="flex flex-col gap-1">
              <NotmeButton
                variant={settingsTab === "appearance" ? "subtle" : "ghost"}
                size="md"
                className="justify-start px-2.5"
                leftIcon={<Palette className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setSettingsTab("appearance")}
              >
                Tampilan
              </NotmeButton>
              <NotmeButton
                variant={settingsTab === "typography" ? "subtle" : "ghost"}
                size="md"
                className="justify-start px-2.5"
                leftIcon={<Type className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setSettingsTab("typography")}
              >
                Tipografi
              </NotmeButton>
              <NotmeButton
                variant={settingsTab === "shortcuts" ? "subtle" : "ghost"}
                size="md"
                className="justify-start px-2.5"
                leftIcon={<Keyboard className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setSettingsTab("shortcuts")}
              >
                Pintasan
              </NotmeButton>
              <NotmeButton
                variant={settingsTab === "data" ? "subtle" : "ghost"}
                size="md"
                className="justify-start px-2.5"
                leftIcon={<Database className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setSettingsTab("data")}
              >
                Data &amp; Ekspor
              </NotmeButton>
            </div>
          </div>

          {/* Right Settings Detail Panel */}
          <div className="flex min-w-0 flex-1 flex-col p-6">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="m-0 text-xl font-semibold tracking-tight text-[var(--notme-text-primary)]">
                {settingsTab === "appearance"
                  ? "Tampilan"
                  : settingsTab === "typography"
                    ? "Tipografi & Editor"
                    : settingsTab === "shortcuts"
                      ? "Pintasan Keyboard"
                      : "Data & Ekspor"}
              </h2>
              <NotmeButton
                variant="ghost"
                size="icon-sm"
                aria-label="Tutup"
                onClick={() => setSettingsOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </NotmeButton>
            </div>

            <NotmeScrollArea className="flex-1 pr-1">
              {settingsTab === "appearance" && (
                <div className="flex flex-col gap-5 px-1.5 py-1">
                  <div className="flex items-center justify-between rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] px-3.5 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <img src="/notme-icon.svg" alt="Notme" className="h-8 w-8 rounded-[8px]" />
                      <div className="flex flex-col leading-tight">
                        <span className="text-[15px] font-bold tracking-tight text-[var(--notme-text-primary)]">
                          Notme
                        </span>
                        <span className="text-[10px] font-semibold tracking-[0.18em] text-[var(--notme-text-muted)]">
                          THINK · LINK · FLOW
                        </span>
                      </div>
                    </div>
                    <NotmeBadge variant="outline">
                      {health ? `v${health.version} · x64` : "v0.2.0 · x64"}
                    </NotmeBadge>
                  </div>

                  <div>
                    <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
                      TEMA
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {THEME_MODES.map((m) => {
                        const Icon = m.value === "light" ? Sun : m.value === "dark" ? Moon : Monitor;
                        const selected = themeMode === m.value;
                        return (
                          <NotmeButton
                            key={m.value}
                            variant="secondary"
                            className={`h-[80px] flex-col gap-1.5 rounded-[12px] ${
                              selected
                                ? "border-2 border-[var(--notme-accent)] bg-[var(--notme-bg-app)] text-[var(--notme-accent-text)]"
                                : ""
                            }`}
                            onClick={() => {
                              setThemeMode(m.value);
                              if (activeWorkspaceId) {
                                void tauriApi
                                  .updateWorkspace({ id: activeWorkspaceId, theme: m.value })
                                  .then(() => queryClient.invalidateQueries({ queryKey: ["workspaces"] }));
                              }
                            }}
                          >
                            <Icon className="h-5 w-5" aria-hidden="true" />
                            <span>{m.label}</span>
                          </NotmeButton>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
                      WARNA AKSEN
                    </div>
                    <div className="flex items-center gap-3 px-1.5 py-1">
                      {ACCENT_THEMES.map((a) => {
                        const selected = accentTheme === a.value;
                        return (
                          <NotmeButton
                            key={a.value}
                            variant="ghost"
                            size="icon-sm"
                            aria-label={a.label}
                            data-testid={`accent-swatch-${a.value}`}
                            className={`h-8 w-8 shrink-0 rounded-full p-0 transition-shadow ${
                              selected
                                ? "ring-2 ring-[var(--notme-text-primary)] ring-offset-2 ring-offset-[var(--notme-bg-elevated)]"
                                : "hover:ring-2 hover:ring-[var(--notme-border-strong)] hover:ring-offset-1 hover:ring-offset-[var(--notme-bg-elevated)]"
                            }`}
                            style={{ backgroundColor: a.hex }}
                            onClick={() => {
                              setAccentTheme(a.value);
                              if (activeWorkspaceId) {
                                void tauriApi
                                  .updateWorkspace({ id: activeWorkspaceId, accent: a.value })
                                  .then(() => queryClient.invalidateQueries({ queryKey: ["workspaces"] }));
                              }
                            }}
                          >
                            {selected && <Check className="h-3.5 w-3.5 text-white" aria-hidden="true" />}
                          </NotmeButton>
                        );
                      })}
                    </div>
                  </div>

                  <div className="border-t border-[var(--notme-border)] pt-3">
                    <NotmeSwitch
                      checked={!focusMode}
                      onCheckedChange={(checked) => setFocusMode(!checked)}
                      label="Tampilkan sidebar & navigasi penuh"
                      description="Matikan untuk masuk ke mode menulis fokus tanpa gangguan."
                    />
                  </div>
                </div>
              )}

              {settingsTab === "typography" && (
                <div className="flex flex-col gap-5">
                  <div>
                    <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
                      KELUARGA FONT EDITOR
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {EDITOR_FONTS.map((f) => (
                        <NotmeButton
                          key={f.value}
                          data-testid={`setting-font-${f.value}`}
                          variant={editorFontFamily === f.value ? "subtle" : "secondary"}
                          size="md"
                          onClick={() => setEditorFontFamily(f.value)}
                        >
                          {f.label}
                        </NotmeButton>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
                      UKURAN TEKS
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {([14, 15, 16, 18] as const).map((sz) => (
                        <NotmeButton
                          key={sz}
                          variant={editorFontSize === sz ? "subtle" : "secondary"}
                          size="sm"
                          onClick={() => setEditorFontSize(sz)}
                        >
                          {sz}px
                        </NotmeButton>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
                      <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>SKALA ANTARMUKA (SCALE)</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {EDITOR_SCALES.map((sc) => (
                        <NotmeButton
                          key={sc}
                          data-testid={`setting-scale-${sc}`}
                          variant={editorScale === sc ? "subtle" : "secondary"}
                          size="sm"
                          onClick={() => setEditorScale(sc)}
                        >
                          {sc}%
                        </NotmeButton>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[var(--notme-border)] pt-4">
                    <NotmeSwitch
                      data-testid="setting-full-width"
                      checked={editorFullWidth}
                      onCheckedChange={setEditorFullWidth}
                      label="Tata letak lebar penuh"
                      description="Memperluas area editor memenuhi lebar jendela."
                    />
                  </div>
                </div>
              )}

              {settingsTab === "shortcuts" && (
                <div className="flex flex-col gap-2 text-sm">
                  {[
                    ["Command Palette", "Ctrl + K"],
                    ["Pencarian FTS5 Global", "Ctrl + Shift + F"],
                    ["Cari dalam Dokumen", "Ctrl + F"],
                    ["Slash Command Menu", "/"],
                    ["Tautan Halaman (Backlink)", "[["],
                    ["Duplikat Blok Aktif", "Ctrl + D"],
                    ["Perbesar / Perkecil Scale", "Ctrl + = / -"],
                    ["Reset Skala (120%)", "Ctrl + 0"],
                    ["Buka / Tutup Sidebar", "Ctrl + \\"],
                  ].map(([label, keys]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between border-b border-[var(--notme-border)] py-2.5"
                    >
                      <span className="text-[var(--notme-text-primary)]">{label}</span>
                      <kbd className="rounded-[6px] border border-[var(--notme-border)] bg-[var(--notme-bg-sidebar)] px-2 py-0.5 font-mono text-xs text-[var(--notme-text-muted)]">
                        {keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              )}

              {settingsTab === "data" && (
                <div className="flex flex-col gap-4">
                  <p className="m-0 text-sm text-[var(--notme-text-muted)]">
                    Seluruh catatan, database relasional, backlinks, dan snapshot versi tersimpan lokal di perangkat Anda.
                  </p>
                  <div className="rounded-[10px] border border-[var(--notme-border)] bg-[var(--notme-bg-subtle)] px-3.5 py-2.5 text-xs text-[var(--notme-text-muted)]">
                    Diagnostik Penyimpanan:{" "}
                    <span className="font-mono font-medium text-[var(--notme-text-primary)]">
                      {health ? `${health.dbEngine}${health.fts5Enabled ? " · FTS5" : ""}` : "Local SQLite"}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <NotmeButton
                      variant="primary"
                      className="w-fit"
                      leftIcon={<Download className="h-4 w-4" aria-hidden="true" />}
                      onClick={() => {
                        setSettingsOpen(false);
                        setExportImportOpen(true);
                      }}
                    >
                      Buka Ekspor &amp; Impor (.md, .json, HTML, PDF)
                    </NotmeButton>
                    <NotmeButton
                      data-testid="setting-open-logs"
                      variant="secondary"
                      className="w-fit"
                      leftIcon={<FolderOpen className="h-4 w-4" aria-hidden="true" />}
                      onClick={async () => {
                        try {
                          const dir = await tauriApi.openLogDir();
                          notmeToast.info({
                            title: "Folder log diagnostik",
                            description: dir,
                          });
                        } catch (err) {
                          notmeToast.error({
                            title: "Gagal membuka folder log",
                            description:
                              err instanceof Error ? err.message : "Periksa izin direktori lokal.",
                          });
                        }
                      }}
                    >
                      Buka Folder Log
                    </NotmeButton>
                    <NotmeButton
                      data-testid="setting-purge-assets"
                      variant="secondary"
                      className="w-fit"
                      leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                      onClick={async () => {
                        try {
                          const removed = await tauriApi.purgeOrphanAssets();
                          notmeToast.success({
                            title: "Pembersihan aset selesai",
                            description:
                              removed > 0
                                ? `${removed} berkas lampiran tidak terpakai telah dihapus.`
                                : "Tidak ada berkas lampiran yatim ditemukan.",
                          });
                        } catch (err) {
                          notmeToast.error({
                            title: "Gagal membersihkan aset yatim",
                            description:
                              err instanceof Error ? err.message : "Periksa folder assets lokal.",
                          });
                        }
                      }}
                    >
                      Bersihkan Aset Yatim
                    </NotmeButton>
                  </div>
                </div>
              )}
            </NotmeScrollArea>
          </div>
        </div>
      </NotmeModal>

      {exportImportOpen && (
        <Suspense fallback={null}>
          <ExportImportModal />
        </Suspense>
      )}
      {templateGalleryOpen && (
        <Suspense fallback={null}>
          <TemplateGalleryModal />
        </Suspense>
      )}
      <PeekPageModal />
    </div>
  );
}
