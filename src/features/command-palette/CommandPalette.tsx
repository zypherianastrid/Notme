import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarDays,
  Columns2,
  Database,
  Download,
  Eye,
  FileText,
  FolderKanban,
  History,
  LayoutTemplate,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
} from "lucide-react";
import {
  NotmeCommandDialog,
  NotmeCommandEmpty,
  NotmeCommandGroup,
  NotmeCommandInput,
  NotmeCommandItem,
  NotmeCommandList,
} from "@/components/ui";
import {
  getDefaultSprintSchema,
  serializeViewConfig,
} from "@/features/database/databaseEngine";
import { getLocalDateString } from "@/lib/date";
import { tauriApi, toPageSummary, type PageKind } from "@/lib/tauri-api";
import { buildJournalTemplate } from "@/lib/templates";
import { useCommandStore, useWorkspaceStore } from "@/stores";

export function CommandPalette() {
  const {
    paletteOpen,
    setPaletteOpen,
    togglePalette,
    setGlobalSearchOpen,
    setVersionHistoryOpen,
    setExportImportOpen,
    setTemplateGalleryOpen,
    setFindInPageOpen,
  } = useCommandStore();
  const {
    activeWorkspaceId,
    pages,
    themeMode,
    openPageInTab,
    openSpecialTab,
    toggleSplitPane,
    toggleFocusMode,
    setFocusMode,
    setThemeMode,
    setSettingsOpen,
    upsertPageSummary,
  } = useWorkspaceStore();

  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  useEffect(() => {
    if (!paletteOpen) {
      setDebouncedQuery("");
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 120);
    return () => clearTimeout(timer);
  }, [query, paletteOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        togglePalette();
      } else if (e.key === "Escape" && !paletteOpen) {
        setFocusMode(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen, togglePalette, setFocusMode]);

  const { data: ftsHits = [] } = useQuery({
    queryKey: ["palette-search", activeWorkspaceId, debouncedQuery],
    queryFn: () =>
      activeWorkspaceId && debouncedQuery.trim()
        ? tauriApi.searchWorkspace(activeWorkspaceId, debouncedQuery, 8)
        : Promise.resolve([]),
    enabled: paletteOpen && Boolean(activeWorkspaceId) && debouncedQuery.trim().length > 0,
  });

  const createWorkspaceItem = async (
    defaultTitle: string,
    icon: string,
    kind: PageKind = "doc"
  ) => {
    if (!activeWorkspaceId) return;
    setPaletteOpen(false);
    const created = await tauriApi.createPage({
      workspaceId: activeWorkspaceId,
      title: query.trim() || defaultTitle,
      icon,
      kind,
    });
    if (kind === "database") {
      await tauriApi.createDatabase({
        workspaceId: activeWorkspaceId,
        pageId: created.id,
        title: created.title,
        schemaJson: JSON.stringify(getDefaultSprintSchema()),
        viewsJson: serializeViewConfig({}),
      });
    }
    upsertPageSummary(toPageSummary(created));
    openPageInTab(created.id, created.title, true);
    setQuery("");
  };

  const handleNewPage = () => createWorkspaceItem("Halaman Baru", "file-text", "doc");
  const handleNewDatabase = () => createWorkspaceItem("Database Baru", "database", "database");

  return (
    <NotmeCommandDialog
      open={paletteOpen}
      onOpenChange={(open) => {
        setPaletteOpen(open);
        if (!open) setQuery("");
      }}
    >
      <NotmeCommandInput value={query} onValueChange={setQuery} />

      <NotmeCommandList>
        <NotmeCommandEmpty>Tidak ada hasil yang cocok.</NotmeCommandEmpty>

        <NotmeCommandGroup heading="PAGES">
          {pages.map((p) => (
            <NotmeCommandItem
              key={p.id}
              value={`${p.title} ${p.id}`}
              icon={<FileText className="h-4 w-4 text-[var(--notme-text-muted)]" aria-hidden="true" />}
              shortcut="Enter"
              onSelect={() => {
                openPageInTab(p.id, p.title);
                setPaletteOpen(false);
              }}
            >
              {p.title}
            </NotmeCommandItem>
          ))}

          {ftsHits
            .filter((h) => !pages.some((p) => p.id === h.pageId))
            .map((hit) => (
              <NotmeCommandItem
                key={`hit-${hit.entityId}`}
                value={`${hit.title} ${hit.snippet}`}
                icon={<FileText className="h-4 w-4 text-[var(--notme-accent)]" aria-hidden="true" />}
                onSelect={() => {
                  openPageInTab(hit.pageId, hit.title);
                  setPaletteOpen(false);
                }}
              >
                {hit.title}
              </NotmeCommandItem>
            ))}
        </NotmeCommandGroup>

        <NotmeCommandGroup heading="ACTIONS">
          <NotmeCommandItem
            value="New page Halaman baru"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            shortcut="Ctrl N"
            onSelect={() => void handleNewPage()}
          >
            New page
          </NotmeCommandItem>

          <NotmeCommandItem
            value="New database Buat database relasional"
            icon={<Database className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => void handleNewDatabase()}
          >
            New database
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Open FTS5 Global Search Pencarian instan"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            shortcut="Ctrl Shift F"
            onSelect={() => {
              setPaletteOpen(false);
              setGlobalSearchOpen(true);
            }}
          >
            Pencarian FTS5 Instan
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Toggle split pane panel berdampingan"
            icon={<Columns2 className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => {
              toggleSplitPane();
              setPaletteOpen(false);
            }}
          >
            Toggle split pane
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Toggle focus mode fokus"
            icon={<Eye className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => {
              toggleFocusMode();
              setPaletteOpen(false);
            }}
          >
            Toggle focus mode
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Toggle theme mode gelap terang"
            icon={
              themeMode === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )
            }
            onSelect={() => {
              setThemeMode(themeMode === "dark" ? "light" : "dark");
              setPaletteOpen(false);
            }}
          >
            {themeMode === "dark" ? "Ganti ke Mode Terang" : "Ganti ke Mode Gelap"}
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Open Trash Sampah"
            icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => {
              openSpecialTab("trash", "Trash");
              setPaletteOpen(false);
            }}
          >
            Buka Sampah
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Version History Riwayat Versi Snapshot"
            icon={<History className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => {
              setPaletteOpen(false);
              setVersionHistoryOpen(true);
            }}
          >
            Riwayat Versi &amp; Snapshot
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Export Import Ekspor Impor Markdown JSON Backup"
            icon={<Download className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => {
              setPaletteOpen(false);
              setExportImportOpen(true);
            }}
          >
            Ekspor &amp; Impor
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Template Gallery Galeri Template"
            icon={<LayoutTemplate className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => {
              setPaletteOpen(false);
              setTemplateGalleryOpen(true);
            }}
          >
            Galeri Template Offline
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Journal Jurnal Harian Daily Note"
            icon={<CalendarDays className="h-4 w-4" aria-hidden="true" />}
            onSelect={async () => {
              setPaletteOpen(false);
              if (!activeWorkspaceId) return;
              const today = getLocalDateString();
              const existing = pages.find((p) => p.title === today);
              if (existing) {
                openPageInTab(existing.id, existing.title);
                return;
              }
              const { contentJson, plainText } = buildJournalTemplate(today);
              const created = await tauriApi.createPage({
                workspaceId: activeWorkspaceId,
                title: today,
                icon: "calendar",
                contentJson,
                plainText,
              });
              upsertPageSummary(toPageSummary(created));
              openPageInTab(created.id, created.title);
            }}
          >
            Buka Jurnal Hari Ini
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Find in Page Cari di Halaman"
            icon={<Search className="h-4 w-4" aria-hidden="true" />}
            shortcut="Ctrl F"
            onSelect={() => {
              setPaletteOpen(false);
              setFindInPageOpen(true);
            }}
          >
            Cari dalam Dokumen
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Smart Collections Favorit"
            icon={<FolderKanban className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => {
              setPaletteOpen(false);
              openSpecialTab("collection", "Smart Collections", "favorites");
            }}
          >
            Buka Smart Collections
          </NotmeCommandItem>

          <NotmeCommandItem
            value="Settings Pengaturan"
            icon={<Settings className="h-4 w-4" aria-hidden="true" />}
            onSelect={() => {
              setSettingsOpen(true);
              setPaletteOpen(false);
            }}
          >
            Pengaturan Tampilan
          </NotmeCommandItem>
        </NotmeCommandGroup>
      </NotmeCommandList>
    </NotmeCommandDialog>
  );
}
