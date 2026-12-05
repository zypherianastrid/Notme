import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Editor } from "@tiptap/react";
import { motion } from "framer-motion";
import {
  Check,
  ClipboardList,
  Columns2,
  Copy,
  Database as DatabaseIcon,
  Download,
  FileText,
  History,
  ImagePlus,
  Info,
  LayoutTemplate,
  Loader2,
  Maximize2,
  MessageSquarePlus,
  MoreHorizontal,
  Search,
  Star,
  Trash2,
  X,
  ZoomIn,
} from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeDropdown,
  NotmeDropdownItem,
  NotmeDropdownSeparator,
  NotmeFilePicker,
  NotmeInput,
  NotmeScrollArea,
  NotmeSelect,
  NotmeSkeleton,
  notmeToast,
} from "@/components/ui";
import type { DatabaseViewType } from "@/features/database/databaseEngine";
import type { SlashActionEvent } from "@/features/editor/SlashCommandMenu";
import { FindInPageBar } from "@/features/editor/FindInPageBar";
import { NotmeEditor } from "@/features/editor/NotmeEditor";
import {
  PageInspectorRail,
  type OutlineHeading,
} from "@/features/editor/PageInspectorRail";
import { DatabaseView } from "@/features/database/DatabaseView";
import { VersionHistoryModal } from "@/features/versions/VersionHistoryModal";
import { PageIconPicker, PageTagPicker } from "./PageTagPicker";
import { pageTransitionVariants } from "@/lib/motion";
import { tauriApi, type Page, type PageSummary } from "@/lib/tauri-api";
import { useCommandStore, useWorkspaceStore } from "@/stores";

const COVER_PRESETS = [
  "linear-gradient(135deg,#6366f1,#8b5cf6)",
  "linear-gradient(135deg,#0f766e,#14b8a6)",
  "linear-gradient(135deg,#be185d,#f472b6)",
  "linear-gradient(135deg,#c2410c,#fb923c)",
  "linear-gradient(135deg,#1e293b,#475569)",
];

const QUICK_VIEWS: { id: DatabaseViewType; label: string }[] = [
  { id: "table", label: "Table" },
  { id: "board", label: "Board" },
  { id: "list", label: "List" },
  { id: "timeline", label: "Timeline" },
  { id: "calendar", label: "Calendar" },
  { id: "gallery", label: "Gallery" },
  { id: "form", label: "Form" },
];

interface PageViewProps {
  pageId: string | null;
  paneRole: "left" | "right";
  compact?: boolean;
  onCloseSplit?: () => void;
  onChangeSplitPage?: (pageId: string) => void;
}

export function PageView({
  pageId,
  paneRole,
  compact = false,
  onCloseSplit,
  onChangeSplitPage,
}: PageViewProps) {
  const queryClient = useQueryClient();
  const {
    pages,
    upsertPageSummary,
    toggleSplitPane,
    editorFontFamily,
    editorFontSize,
    editorFullWidth,
    editorScale,
    setEditorScale,
    setEditorFullWidth,
    setPreferredDbView,
    openPageInTab,
    setExpanded,
  } = useWorkspaceStore();
  const {
    versionHistoryOpen,
    setVersionHistoryOpen,
    setExportImportOpen,
    setTemplateGalleryOpen,
    findInPageOpen,
    setFindInPageOpen,
  } = useCommandStore();
  const [titleDraft, setTitleDraft] = useState("");
  const [headings, setHeadings] = useState<OutlineHeading[]>([]);
  const [saveStatus, setSaveStatus] = useState<"saved" | "saving">("saved");
  const [editorInstance, setEditorInstance] = useState<Editor | null>(null);
  const [restoreVersion, setRestoreVersion] = useState(0);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  useEffect(() => {
    if (paneRole !== "left" || compact) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        setFindInPageOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paneRole, compact, setFindInPageOpen]);

  const { data: page, isLoading } = useQuery({
    queryKey: ["page", pageId],
    queryFn: () => (pageId ? tauriApi.getPage(pageId) : Promise.resolve(null)),
    enabled: Boolean(pageId),
  });

  const { data: backlinks = [] } = useQuery({
    queryKey: ["backlinks", pageId],
    queryFn: () => (pageId ? tauriApi.getBacklinks(pageId) : Promise.resolve([])),
    enabled: Boolean(pageId),
  });

  useEffect(() => {
    if (page) setTitleDraft(page.title);
  }, [page?.id, page?.title]);

  const commitTitle = async () => {
    if (!page) return;
    const trimmed = titleDraft.trim() || "Untitled";
    if (trimmed === page.title) return;
    const updated = await tauriApi.updatePage({ id: page.id, title: trimmed });
    upsertPageSummary({
      id: updated.id,
      workspaceId: updated.workspaceId,
      parentId: updated.parentId,
      title: updated.title,
      icon: updated.icon,
      isFavorite: updated.isFavorite,
      isTrashed: updated.isTrashed,
      trashedAt: updated.trashedAt,
      sortOrder: updated.sortOrder,
      updatedAt: updated.updatedAt,
    });
    void queryClient.invalidateQueries({ queryKey: ["page", page.id] });
  };

  const syncUpdated = (updated: Page) => {
    upsertPageSummary({
      id: updated.id,
      workspaceId: updated.workspaceId,
      parentId: updated.parentId,
      title: updated.title,
      icon: updated.icon,
      isFavorite: updated.isFavorite,
      isTrashed: updated.isTrashed,
      trashedAt: updated.trashedAt,
      sortOrder: updated.sortOrder,
      updatedAt: updated.updatedAt,
    });
    void queryClient.invalidateQueries({ queryKey: ["page", updated.id] });
  };

  const applyCover = async (value: string | null) => {
    if (!page) return;
    syncUpdated(await tauriApi.updatePage({ id: page.id, coverUrl: value }));
  };

  const convertToDatabase = async (view: DatabaseViewType) => {
    if (!page) return;
    setPreferredDbView(page.id, view);
    syncUpdated(await tauriApi.updatePage({ id: page.id, icon: "database" }));
    notmeToast.success({ title: `Database (${view}) dibuat`, description: page.title });
  };

  const createSubpage = async () => {
    if (!page) return;
    const created = await tauriApi.createPage({
      workspaceId: page.workspaceId,
      parentId: page.id,
      title: "Sub-halaman Baru",
      icon: "file-text",
    });
    setExpanded(page.id, true);
    syncUpdated(created);
    editorInstance
      ?.chain()
      .focus()
      .insertContent([
        { type: "wikiLink", attrs: { pageId: created.id, title: created.title } },
        { type: "text", text: " " },
      ])
      .run();
  };

  const handleSlashAction = (action: SlashActionEvent) => {
    if (action.type === "create-subpage") void createSubpage();
    else if (action.type === "open-database") void convertToDatabase(action.view);
    else setTemplateGalleryOpen(true);
  };

  const addComment = () => {
    editorInstance
      ?.chain()
      .focus("start")
      .insertContent({
        type: "callout",
        content: [{ type: "paragraph", content: [{ type: "text", text: "Komentar: " }] }],
      })
      .run();
  };

  const duplicatePage = async () => {
    if (!page) return;
    const created = await tauriApi.createPage({
      workspaceId: page.workspaceId,
      parentId: page.parentId ?? undefined,
      title: `${page.title} (Salinan)`,
      icon: page.icon ?? "file-text",
    });
    const copied = await tauriApi.updatePage({
      id: created.id,
      contentJson: page.contentJson,
      plainText: page.plainText,
    });
    syncUpdated(copied);
    openPageInTab(copied.id, copied.title);
  };

  const trashCurrent = async () => {
    if (!page) return;
    await tauriApi.trashPage(page.id);
    void queryClient.invalidateQueries({ queryKey: ["pages"] });
    notmeToast.success({ title: "Halaman dipindahkan ke Sampah" });
  };

  const handleCoverFile = (files: FileList) => {
    const file = files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") void applyCover(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const toggleFavorite = async () => {
    if (!page) return;
    const updated = await tauriApi.updatePage({
      id: page.id,
      isFavorite: !page.isFavorite,
    });
    upsertPageSummary({
      id: updated.id,
      workspaceId: updated.workspaceId,
      parentId: updated.parentId,
      title: updated.title,
      icon: updated.icon,
      isFavorite: updated.isFavorite,
      isTrashed: updated.isTrashed,
      trashedAt: updated.trashedAt,
      sortOrder: updated.sortOrder,
      updatedAt: updated.updatedAt,
    });
    void queryClient.invalidateQueries({ queryKey: ["page", page.id] });
  };

  const handleJumpToHeading = (pos: number) => {
    if (!editorInstance) return;
    editorInstance.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
  };

  const handleLinkMention = async (sourcePage: PageSummary) => {
    if (!page) return;
    await tauriApi.syncPageLinks(page.workspaceId, sourcePage.id, [
      { targetPageId: page.id, linkText: page.title },
    ]);
    void queryClient.invalidateQueries({ queryKey: ["backlinks", page.id] });
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 flex-col gap-4 p-10">
        <NotmeSkeleton className="h-8 w-1/3" />
        <NotmeSkeleton className="h-4 w-2/3" />
        <NotmeSkeleton variant="card" className="h-32" />
      </div>
    );
  }

  if (!page) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
        <FileText className="mb-3 h-8 w-8 text-[var(--notme-text-muted)]" aria-hidden="true" />
        <div className="text-sm font-medium text-[var(--notme-text-primary)]">
          Pilih atau buat halaman dari sidebar
        </div>
      </div>
    );
  }

  const parentPage = page.parentId ? pages.find((p) => p.id === page.parentId) : null;
  const isDatabasePage = page.title === "Sprint Board" || page.icon === "database";

  if (isDatabasePage) {
    return (
      <div data-testid={`split-pane-${paneRole}`} className="flex h-full min-w-0 flex-1 overflow-hidden">
        <DatabaseView page={page} />
      </div>
    );
  }

  return (
    <div data-testid={`split-pane-${paneRole}`} className="flex h-full min-w-0 flex-1 overflow-hidden">
      <NotmeScrollArea className="h-full flex-1 bg-[var(--notme-bg-app)]">
        <motion.div
          key={page.id}
          variants={pageTransitionVariants}
          initial="hidden"
          animate="visible"
          className={
            compact
              ? "px-10 py-9"
              : editorFullWidth
                ? "flex min-h-[calc(100vh-8rem)] w-full flex-col px-14 py-12"
                : "mx-auto flex min-h-[calc(100vh-8rem)] max-w-[820px] flex-col px-14 py-12"
          }
          style={{
            fontFamily:
              editorFontFamily === "serif"
                ? "Georgia, Cambria, 'Times New Roman', serif"
                : editorFontFamily === "mono"
                  ? "var(--font-mono)"
                  : "var(--font-sans)",
            fontSize: `${Math.round(editorFontSize * (editorScale / 100))}px`,
          }}
        >
          {paneRole === "left" && !compact && (
            <FindInPageBar
              open={findInPageOpen}
              onClose={() => setFindInPageOpen(false)}
              editor={editorInstance}
            />
          )}
          {/* Breadcrumb & Actions */}
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[13px] text-[var(--notme-text-muted)]">
              <PageIconPicker
                pageId={page.id}
                currentIcon={page.icon}
                onUpdated={(summary) => upsertPageSummary(summary)}
              />
              <span>
                {paneRole === "right"
                  ? "Panel kanan"
                  : parentPage
                    ? `${parentPage.title} / ${page.title}`
                    : page.title}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <NotmeBadge
                data-testid="autosave-status"
                variant={saveStatus === "saving" ? "warning" : "success"}
                icon={
                  saveStatus === "saving" ? (
                    <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  ) : (
                    <Check className="h-3 w-3" aria-hidden="true" />
                  )
                }
              >
                {saveStatus === "saving" ? "Menyimpan..." : "Tersimpan"}
              </NotmeBadge>

              {paneRole === "right" && onChangeSplitPage && (
                <NotmeSelect
                  value={page.id}
                  onValueChange={onChangeSplitPage}
                  options={pages.map((p) => ({ value: p.id, label: p.title }))}
                  className="w-44"
                />
              )}

              <NotmeButton
                variant={page.isFavorite ? "subtle" : "ghost"}
                size="icon-sm"
                aria-label="Favorit"
                onClick={() => void toggleFavorite()}
              >
                <Star className="h-4 w-4" aria-hidden="true" />
              </NotmeButton>

              {paneRole === "left" && !compact && (
                <>
                  <NotmeButton
                    data-testid="page-find-btn"
                    variant={findInPageOpen ? "subtle" : "ghost"}
                    size="icon-sm"
                    aria-label="Cari di halaman"
                    onClick={() => setFindInPageOpen(!findInPageOpen)}
                  >
                    <Search className="h-4 w-4" aria-hidden="true" />
                  </NotmeButton>

                  <NotmeButton
                    data-testid="page-versions-btn"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Riwayat versi"
                    onClick={() => setVersionHistoryOpen(true)}
                  >
                    <History className="h-4 w-4" aria-hidden="true" />
                  </NotmeButton>

                  <NotmeButton
                    data-testid="page-export-btn"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Ekspor dan Impor"
                    onClick={() => setExportImportOpen(true)}
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </NotmeButton>

                  <NotmeButton
                    data-testid="page-inspector-btn"
                    variant={inspectorOpen ? "subtle" : "ghost"}
                    size="icon-sm"
                    aria-label="Info dan Outline dokumen"
                    onClick={() => setInspectorOpen((v) => !v)}
                  >
                    <Info className="h-4 w-4" aria-hidden="true" />
                  </NotmeButton>

                  <NotmeButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Buka panel berdampingan"
                    onClick={() => toggleSplitPane()}
                  >
                    <Columns2 className="h-4 w-4" aria-hidden="true" />
                  </NotmeButton>
                </>
              )}

              <NotmeDropdown
                trigger={
                  <NotmeButton
                    data-testid="page-more-btn"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Menu halaman"
                  >
                    <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                  </NotmeButton>
                }
              >
                {([100, 110, 120, 135, 150] as const).map((sc) => (
                  <NotmeDropdownItem
                    key={sc}
                    icon={<ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />}
                    onSelect={() => setEditorScale(sc)}
                  >
                    {`Scale ${sc}%${editorScale === sc ? " ✓" : ""}`}
                  </NotmeDropdownItem>
                ))}
                <NotmeDropdownSeparator />
                <NotmeDropdownItem
                  icon={<Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  onSelect={() => setEditorFullWidth(!editorFullWidth)}
                >
                  {editorFullWidth ? "Lebar Normal" : "Lebar Penuh"}
                </NotmeDropdownItem>
                <NotmeDropdownItem
                  icon={<MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />}
                  onSelect={addComment}
                >
                  Tambah Komentar
                </NotmeDropdownItem>
                <NotmeDropdownItem
                  icon={<ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />}
                  onSelect={() => void applyCover(page.coverUrl ? null : COVER_PRESETS[0]!)}
                >
                  {page.coverUrl ? "Hapus Cover" : "Tambah Cover"}
                </NotmeDropdownItem>
                <NotmeDropdownItem
                  icon={<Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  onSelect={() => void duplicatePage()}
                >
                  Duplikat Halaman
                </NotmeDropdownItem>
                <NotmeDropdownItem
                  icon={<History className="h-3.5 w-3.5" aria-hidden="true" />}
                  onSelect={() => setVersionHistoryOpen(true)}
                >
                  Riwayat Versi
                </NotmeDropdownItem>
                <NotmeDropdownItem
                  icon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
                  onSelect={() => setExportImportOpen(true)}
                >
                  Ekspor &amp; Impor
                </NotmeDropdownItem>
                <NotmeDropdownSeparator />
                <NotmeDropdownItem
                  danger
                  icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  onSelect={() => void trashCurrent()}
                >
                  Hapus ke Sampah
                </NotmeDropdownItem>
              </NotmeDropdown>

              {paneRole === "right" && onCloseSplit && (
                <NotmeButton
                  data-testid="split-pane-close"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Tutup panel split"
                  onClick={onCloseSplit}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </NotmeButton>
              )}
            </div>
          </div>

          {page.coverUrl && (
            <div
              data-testid="page-cover"
              className="mb-4 h-[140px] w-full rounded-[12px] border border-[var(--notme-border)] bg-cover bg-center"
              style={
                page.coverUrl.startsWith("linear-gradient")
                  ? { backgroundImage: page.coverUrl }
                  : { backgroundImage: `url(${page.coverUrl})` }
              }
            />
          )}

          {/* Hover action strip */}
          <div className="group/title">
            <div className="mb-1 flex h-6 items-center gap-1 opacity-0 transition-opacity duration-150 group-hover/title:opacity-100 focus-within:opacity-100">
              <NotmeDropdown
                trigger={
                  <NotmeButton
                    data-testid="page-add-cover"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-1.5 text-xs text-[var(--notme-text-muted)]"
                    leftIcon={<ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    {page.coverUrl ? "Ubah cover" : "Tambah cover"}
                  </NotmeButton>
                }
              >
                {COVER_PRESETS.map((c, i) => (
                  <NotmeDropdownItem key={c} onSelect={() => void applyCover(c)}>
                    {`Gradien ${i + 1}`}
                  </NotmeDropdownItem>
                ))}
                <NotmeDropdownSeparator />
                {page.coverUrl && (
                  <NotmeDropdownItem danger onSelect={() => void applyCover(null)}>
                    Hapus cover
                  </NotmeDropdownItem>
                )}
              </NotmeDropdown>
              <NotmeFilePicker accept="image/*" onFilesSelected={handleCoverFile}>
                {(openPicker) => (
                  <NotmeButton
                    variant="ghost"
                    size="sm"
                    className="h-6 px-1.5 text-xs text-[var(--notme-text-muted)]"
                    onClick={openPicker}
                  >
                    Cover dari file
                  </NotmeButton>
                )}
              </NotmeFilePicker>
              <NotmeButton
                data-testid="page-add-comment"
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-xs text-[var(--notme-text-muted)]"
                leftIcon={<MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={addComment}
              >
                Tambah komentar
              </NotmeButton>
            </div>

          {/* Page Title (flush with document content like Main.dc.html) */}
          <NotmeInput
            value={titleDraft}
            onChange={(e) => setTitleDraft(e.target.value)}
            onBlur={() => void commitTitle()}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            placeholder="Halaman baru"
            className="h-auto rounded-[8px] border-transparent bg-transparent px-0 py-0.5 text-[2.4rem] font-bold leading-[1.18] tracking-[-0.02em] focus-within:border-[var(--notme-border)] focus-within:bg-[var(--notme-bg-elevated)] focus-within:px-2"
          />
          </div>

          <div className="mb-5 mt-1.5 flex flex-wrap items-center gap-2">
            {page.isFavorite && <NotmeBadge variant="success">Favorit</NotmeBadge>}
            <PageTagPicker pageId={page.id} />
          </div>

          {/* TipTap Block Editor */}
          <NotmeEditor
            key={`${page.id}-${restoreVersion}`}
            page={page}
            onHeadingsChange={setHeadings}
            onSaveStatusChange={setSaveStatus}
            onEditorReady={setEditorInstance}
            onSlashAction={handleSlashAction}
            onSaved={() => {
              void queryClient.invalidateQueries({ queryKey: ["backlinks"] });
              void queryClient.invalidateQueries({ queryKey: ["page", page.id] });
            }}
          />

          {!page.plainText?.trim() && (
            <div
              data-testid="quick-start-bar"
              className="mt-auto flex flex-wrap items-center gap-1.5 pt-10 text-xs text-[var(--notme-text-muted)]"
            >
              <span className="mr-1">Mulai cepat dengan</span>
              <NotmeButton
                data-testid="quick-database"
                variant="secondary"
                size="sm"
                leftIcon={<DatabaseIcon className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => void convertToDatabase("table")}
              >
                Database
              </NotmeButton>
              <NotmeButton
                data-testid="quick-form"
                variant="secondary"
                size="sm"
                leftIcon={<ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => void convertToDatabase("form")}
              >
                Form
              </NotmeButton>
              <NotmeButton
                data-testid="quick-templates"
                variant="secondary"
                size="sm"
                leftIcon={<LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />}
                onClick={() => setTemplateGalleryOpen(true)}
              >
                Templates
              </NotmeButton>
              <NotmeDropdown
                trigger={
                  <NotmeButton
                    data-testid="quick-more"
                    variant="secondary"
                    size="icon-sm"
                    aria-label="Tampilan database lainnya"
                  >
                    <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                  </NotmeButton>
                }
              >
                {QUICK_VIEWS.map((v) => (
                  <NotmeDropdownItem key={v.id} onSelect={() => void convertToDatabase(v.id)}>
                    {v.label}
                  </NotmeDropdownItem>
                ))}
              </NotmeDropdown>
            </div>
          )}
        </motion.div>
      </NotmeScrollArea>

      {!compact && (
        <>
          {inspectorOpen && (
            <PageInspectorRail
              pageTitle={page.title}
              plainText={page.plainText}
              updatedAt={page.updatedAt}
              headings={headings}
              backlinks={backlinks}
              allPages={pages}
              onJumpToHeading={handleJumpToHeading}
              onLinkUnlinkedMention={(src) => void handleLinkMention(src)}
            />
          )}
          <VersionHistoryModal
            open={versionHistoryOpen}
            onOpenChange={setVersionHistoryOpen}
            page={page}
            onRestored={(restored) => {
              setTitleDraft(restored.title);
              upsertPageSummary({
                id: restored.id,
                workspaceId: restored.workspaceId,
                parentId: restored.parentId,
                title: restored.title,
                icon: restored.icon,
                isFavorite: restored.isFavorite,
                isTrashed: restored.isTrashed,
                trashedAt: restored.trashedAt,
                sortOrder: restored.sortOrder,
                updatedAt: restored.updatedAt,
              });
              setRestoreVersion((v) => v + 1);
            }}
          />
        </>
      )}
    </div>
  );
}
