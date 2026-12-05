import { useMemo, useRef, useState, type CSSProperties } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { AnimatePresence, motion } from "framer-motion";
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ChevronsUpDown,
  Columns2,
  Database,
  ExternalLink,
  FilePlus2,
  FileText,
  Folder,
  FolderInput,
  FolderKanban,
  GripVertical,
  Inbox,
  LayoutTemplate,
  Lightbulb,
  Network,
  Palette,
  Plus,
  Rocket,
  Search,
  Settings,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeContextMenu,
  NotmeContextMenuItem,
  NotmeContextMenuSeparator,
  NotmeDropdown,
  NotmeDropdownItem,
  NotmeDropdownLabel,
  NotmeDropdownSeparator,
  NotmeInput,
  NotmeModal,
  NotmeScrollArea,
  notmeToast,
} from "@/components/ui";
import { cn } from "@/lib/cn";
import { collapseVariants } from "@/lib/motion";
import { getLocalDateString } from "@/lib/date";
import { tauriApi, toPageSummary, type PageSummary } from "@/lib/tauri-api";
import { buildJournalTemplate } from "@/lib/templates";
import { useCommandStore, useWorkspaceStore } from "@/stores";

interface TreeNode extends PageSummary {
  children: TreeNode[];
}

function buildTree(pages: PageSummary[]): TreeNode[] {
  const map = new Map<string, TreeNode>();
  for (const p of pages) {
    map.set(p.id, { ...p, children: [] });
  }
  const roots: TreeNode[] = [];
  for (const node of map.values()) {
    if (node.parentId && map.has(node.parentId)) {
      map.get(node.parentId)?.children.push(node);
    } else {
      roots.push(node);
    }
  }
  const sortRecursive = (items: TreeNode[]) => {
    items.sort((a, b) => a.sortOrder - b.sortOrder);
    for (const item of items) sortRecursive(item.children);
  };
  sortRecursive(roots);
  return roots;
}

interface SortableTreeItemProps {
  node: TreeNode;
  depth: number;
  activePageId: string | null;
  expandedIds: Record<string, boolean>;
  onSelect: (page: PageSummary) => void;
  onToggleExpand: (pageId: string) => void;
  onCreateChild: (parentId: string) => void;
  onRequestMove: (page: PageSummary) => void;
  onOpenNewTab: (page: PageSummary) => void;
  onOpenSplit: (page: PageSummary) => void;
  onToggleFavorite: (page: PageSummary) => void;
  onTrash: (page: PageSummary) => void;
}

function collectSubtreeIds(pages: PageSummary[], rootId: string): Set<string> {
  const blocked = new Set<string>([rootId]);
  const queue = [rootId];
  while (queue.length > 0) {
    const cur = queue.pop()!;
    for (const p of pages) {
      if (p.parentId === cur && !blocked.has(p.id)) {
        blocked.add(p.id);
        queue.push(p.id);
      }
    }
  }
  return blocked;
}

function renderPageIcon(icon: string | null) {
  if (icon === "calendar" || icon === "📅") {
    return <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
  if (icon && !/^[a-z0-9_-]+$/i.test(icon)) {
    return (
      <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center text-xs leading-none">
        {icon}
      </span>
    );
  }
  switch (icon) {
    case "folder":
      return <Folder className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "star":
      return <Star className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "palette":
      return <Palette className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "database":
      return <Database className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "book":
      return <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "calendar":
      return <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "search":
      return <Search className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "lightbulb":
      return <Lightbulb className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "rocket":
      return <Rocket className="h-4 w-4 shrink-0" aria-hidden="true" />;
    case "sparkles":
      return <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />;
    default:
      return <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />;
  }
}

function SortableTreeItem({
  node,
  depth,
  activePageId,
  expandedIds,
  onSelect,
  onToggleExpand,
  onCreateChild,
  onRequestMove,
  onOpenNewTab,
  onOpenSplit,
  onToggleFavorite,
  onTrash,
}: SortableTreeItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: node.id,
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };

  const hasChildren = node.children.length > 0;
  const isExpanded = Boolean(expandedIds[node.id]);
  const isActive = node.id === activePageId;

  const iconEl = renderPageIcon(node.icon);

  return (
    <div ref={setNodeRef} style={style}>
      <NotmeContextMenu
        menu={
          <>
            <NotmeContextMenuItem
              icon={<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={() => onOpenNewTab(node)}
            >
              Buka di tab baru
            </NotmeContextMenuItem>
            <NotmeContextMenuItem
              icon={<Columns2 className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={() => onOpenSplit(node)}
            >
              Buka di split pane
            </NotmeContextMenuItem>
            <NotmeContextMenuItem
              icon={<FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={() => onCreateChild(node.id)}
            >
              Tambah sub-halaman
            </NotmeContextMenuItem>
            <NotmeContextMenuItem
              icon={<FolderInput className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={() => onRequestMove(node)}
            >
              Pindahkan ke...
            </NotmeContextMenuItem>
            <NotmeContextMenuItem
              icon={<Star className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={() => onToggleFavorite(node)}
            >
              {node.isFavorite ? "Hapus dari favorit" : "Tambah ke favorit"}
            </NotmeContextMenuItem>
            <NotmeContextMenuSeparator />
            <NotmeContextMenuItem
              danger
              icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
              onSelect={() => onTrash(node)}
            >
              Pindah ke Sampah
            </NotmeContextMenuItem>
          </>
        }
      >
        <div
          className={cn(
            "group flex h-8 items-center gap-1 rounded-[8px] pr-1 transition-colors",
            isActive
              ? "bg-[var(--notme-accent-soft)] text-[var(--notme-accent-text)] font-medium"
              : "text-[var(--notme-text-secondary)] hover:bg-[var(--notme-border)]/45 hover:text-[var(--notme-text-primary)]"
          )}
          style={{ paddingLeft: `${8 + depth * 14}px` }}
        >
          <span
            {...attributes}
            {...listeners}
            className="inline-flex h-5 w-4 shrink-0 cursor-grab items-center justify-center opacity-0 transition-opacity group-hover:opacity-60 group-focus-within:opacity-60 focus-visible:opacity-100 active:cursor-grabbing"
            aria-label={`Seret ${node.title}`}
          >
            <GripVertical className="h-3 w-3" aria-hidden="true" />
          </span>

          {hasChildren ? (
            <NotmeButton
              variant="ghost"
              size="icon-sm"
              className="h-5 w-5 p-0"
              aria-label={isExpanded ? `Tutup ${node.title}` : `Buka ${node.title}`}
              onClick={() => onToggleExpand(node.id)}
            >
              {isExpanded ? (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </NotmeButton>
          ) : (
            <span className="w-1 shrink-0" />
          )}

          <NotmeButton
            variant="ghost"
            size="sm"
            className={cn(
              "h-7 flex-1 justify-start gap-2 px-1.5 font-normal hover:bg-transparent",
              isActive && "font-medium text-[var(--notme-accent-text)]"
            )}
            onClick={() => onSelect(node)}
          >
            {iconEl}
            <span className="truncate">{node.title}</span>
          </NotmeButton>

          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label={`Sub-halaman untuk ${node.title}`}
            className="h-5 w-5 p-0 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
            onClick={() => onCreateChild(node.id)}
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
          </NotmeButton>
        </div>
      </NotmeContextMenu>

      <AnimatePresence initial={false}>
        {hasChildren && isExpanded && (
          <motion.div
            variants={collapseVariants}
            initial="collapsed"
            animate="expanded"
            exit="collapsed"
            className="overflow-hidden"
          >
            {node.children.map((child) => (
              <SortableTreeItem
                key={child.id}
                node={child}
                depth={depth + 1}
                activePageId={activePageId}
                expandedIds={expandedIds}
                onSelect={onSelect}
                onToggleExpand={onToggleExpand}
                onCreateChild={onCreateChild}
                onRequestMove={onRequestMove}
                onOpenNewTab={onOpenNewTab}
                onOpenSplit={onOpenSplit}
                onToggleFavorite={onToggleFavorite}
                onTrash={onTrash}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function Sidebar() {
  const queryClient = useQueryClient();
  const {
    workspaces,
    activeWorkspaceId,
    pages,
    trashedPages,
    expandedIds,
    tabs,
    activeTabId,
    setActiveWorkspace,
    setWorkspaces,
    setPages,
    upsertPageSummary,
    toggleExpand,
    setExpanded,
    openPageInTab,
    openSpecialTab,
    toggleSplitPane,
    setSettingsOpen,
  } = useWorkspaceStore();

  const { setPaletteOpen, setTemplateGalleryOpen } = useCommandStore();
  const [newWsModalOpen, setNewWsModalOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [movingPage, setMovingPage] = useState<PageSummary | null>(null);
  const creatingPageRef = useRef(false);
  const lastPageCreateMsRef = useRef(0);
  const creatingWsRef = useRef(false);

  const activeWorkspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? workspaces[0];
  const activeTab = tabs.find((t) => t.id === activeTabId);
  const activePageId = activeTab?.kind === "page" ? activeTab.pageId : null;

  const favorites = useMemo(() => pages.filter((p) => p.isFavorite), [pages]);
  const tree = useMemo(() => buildTree(pages), [pages]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const handleCreatePage = async (parentId: string | null = null) => {
    const now = Date.now();
    if (!activeWorkspaceId || creatingPageRef.current || now - lastPageCreateMsRef.current < 350) {
      return;
    }
    creatingPageRef.current = true;
    lastPageCreateMsRef.current = now;
    try {
      const created = await tauriApi.createPage({
        workspaceId: activeWorkspaceId,
        parentId,
        title: "Halaman Baru",
        icon: "file-text",
      });
      upsertPageSummary(toPageSummary(created));
      if (parentId) setExpanded(parentId, true);
      openPageInTab(created.id, created.title, true);
    } catch (err) {
      notmeToast.error({
        title: "Gagal membuat halaman",
        description: err instanceof Error ? err.message : "Periksa izin penyimpanan lokal.",
      });
    } finally {
      creatingPageRef.current = false;
    }
  };

  const handleToggleFavorite = async (page: PageSummary) => {
    try {
      const updated = await tauriApi.updatePage({
        id: page.id,
        isFavorite: !page.isFavorite,
      });
      upsertPageSummary({ ...page, isFavorite: updated.isFavorite, updatedAt: updated.updatedAt });
    } catch (err) {
      notmeToast.error({
        title: "Gagal memperbarui favorit",
        description: err instanceof Error ? err.message : "Terjadi kesalahan penyimpanan.",
      });
    }
  };

  const handleTrashPage = async (page: PageSummary) => {
    try {
      const trashed = await tauriApi.trashPage(page.id);
      upsertPageSummary({
        ...page,
        isTrashed: true,
        trashedAt: trashed.trashedAt,
        updatedAt: trashed.updatedAt,
      });
      void queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
      notmeToast.info({
        title: "Dipindahkan ke Sampah",
        description: page.title,
        actionLabel: "Urungkan",
        onAction: async () => {
          try {
            const restored = await tauriApi.restorePage(page.id);
            upsertPageSummary({
              ...page,
              isTrashed: false,
              trashedAt: null,
              updatedAt: restored.updatedAt,
            });
            void queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
          } catch (err) {
            notmeToast.error({
              title: "Gagal memulihkan halaman",
              description: err instanceof Error ? err.message : "Coba pulihkan dari Sampah.",
            });
          }
        },
      });
    } catch (err) {
      notmeToast.error({
        title: "Gagal memindahkan ke Sampah",
        description: err instanceof Error ? err.message : "Terjadi kesalahan saat menghapus.",
      });
    }
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const activePage = pages.find((p) => p.id === active.id);
    const overPage = pages.find((p) => p.id === over.id);
    if (!activePage || !overPage) return;

    const siblings = pages
      .filter((p) => p.parentId === overPage.parentId)
      .sort((a, b) => a.sortOrder - b.sortOrder);

    const oldIndex = siblings.findIndex((p) => p.id === activePage.id);
    const newIndex = siblings.findIndex((p) => p.id === overPage.id);
    if (oldIndex < 0 || newIndex < 0) return;

    const prevPages = pages;
    const reordered = arrayMove(siblings, oldIndex, newIndex);
    const updatedPages = pages.map((p) => {
      const idx = reordered.findIndex((r) => r.id === p.id);
      return idx >= 0 ? { ...p, sortOrder: idx } : p;
    });
    setPages(updatedPages, trashedPages);
    try {
      await Promise.all(
        reordered.map((item, idx) => tauriApi.movePage(item.id, overPage.parentId, idx))
      );
    } catch (err) {
      setPages(prevPages, trashedPages);
      notmeToast.error({
        title: "Gagal mengubah urutan halaman",
        description: err instanceof Error ? err.message : "Urutan dikembalikan ke kondisi semula.",
      });
    }
  };

  const handleMoveToParent = async (target: PageSummary, nextParentId: string | null) => {
    setMovingPage(null);
    if (target.parentId === nextParentId) return;
    try {
      const moved = await tauriApi.movePage(target.id, nextParentId, 0);
      upsertPageSummary(toPageSummary(moved));
      if (nextParentId) setExpanded(nextParentId, true);
      void queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
      notmeToast.success({
        title: "Halaman dipindahkan",
        description: nextParentId
          ? `"${target.title}" dipindahkan ke sub-halaman.`
          : `"${target.title}" dipindahkan ke root workspace.`,
      });
    } catch (err) {
      notmeToast.error({
        title: "Gagal memindahkan halaman",
        description: err instanceof Error ? err.message : "Periksa relasi induk-anak halaman.",
      });
    }
  };

  const handleSwitchWorkspace = async (workspaceId: string) => {
    try {
      setActiveWorkspace(workspaceId);
      const allPages = await tauriApi.listPages(workspaceId, true);
      setPages(
        allPages.filter((p) => !p.isTrashed),
        allPages.filter((p) => p.isTrashed)
      );
    } catch (err) {
      notmeToast.error({
        title: "Gagal berpindah workspace",
        description: err instanceof Error ? err.message : "Periksa database lokal.",
      });
    }
  };

  const handleCreateWorkspace = async () => {
    if (!newWsName.trim() || creatingWsRef.current) return;
    creatingWsRef.current = true;
    try {
      const ws = await tauriApi.createWorkspace({
        name: newWsName.trim(),
        icon: newWsName.trim()[0]?.toUpperCase() ?? "W",
      });
      setWorkspaces([...workspaces, ws]);
      setNewWsName("");
      setNewWsModalOpen(false);
      await handleSwitchWorkspace(ws.id);
      notmeToast.success({ title: "Workspace dibuat", description: ws.name });
    } catch (err) {
      notmeToast.error({
        title: "Gagal membuat workspace",
        description: err instanceof Error ? err.message : "Nama tidak valid atau database sibuk.",
      });
    } finally {
      creatingWsRef.current = false;
    }
  };

  const handleOpenTodayJournal = async () => {
    if (!activeWorkspaceId || creatingPageRef.current) return;
    const today = getLocalDateString();
    const existing = pages.find((p) => p.title === today);
    if (existing) {
      openPageInTab(existing.id, existing.title);
      return;
    }
    creatingPageRef.current = true;
    try {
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
      notmeToast.success({ title: "Jurnal hari ini dibuka", description: today });
    } catch (err) {
      notmeToast.error({
        title: "Gagal membuka jurnal",
        description: err instanceof Error ? err.message : "Periksa izin penyimpanan lokal.",
      });
    } finally {
      creatingPageRef.current = false;
    }
  };

  return (
    <aside
      data-testid="workspace-sidebar"
      aria-label="Sidebar Navigasi"
      className="flex h-full w-full flex-col border-r border-[var(--notme-border)] bg-[var(--notme-bg-sidebar)] px-2 py-2 select-none"
    >
      {/* Workspace Switcher */}
      <NotmeDropdown
        trigger={
          <NotmeButton
            data-testid="workspace-switcher"
            variant="secondary"
            className="mb-1.5 h-8 w-full justify-start px-2 shadow-none"
          >
            {!activeWorkspace?.icon || activeWorkspace.icon === "N" ? (
              <img
                src="/notme-icon.svg"
                alt="Notme"
                className="h-[22px] w-[22px] shrink-0 rounded-[6px]"
              />
            ) : (
              <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[6px] bg-[var(--notme-accent)] text-xs font-semibold text-white">
                {activeWorkspace.icon}
              </span>
            )}
            <span className="flex-1 truncate text-left font-semibold text-[var(--notme-text-primary)]">
              {activeWorkspace?.name ?? "Personal"}
            </span>
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] text-[var(--notme-text-muted)]">
              <ChevronsUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </NotmeButton>
        }
      >
        <NotmeDropdownLabel>Workspace Lokal</NotmeDropdownLabel>
        {workspaces.map((ws) => (
          <NotmeDropdownItem key={ws.id} onSelect={() => void handleSwitchWorkspace(ws.id)}>
            {ws.name}
          </NotmeDropdownItem>
        ))}
        <NotmeDropdownSeparator />
        <NotmeDropdownItem
          icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
          onSelect={() => setNewWsModalOpen(true)}
        >
          Buat workspace baru
        </NotmeDropdownItem>
      </NotmeDropdown>

      {/* Primary Quick Nav */}
      <div className="flex flex-col gap-0.5">
        <NotmeButton
          variant="ghost"
          size="sm"
          className="h-8 w-full justify-start px-2 font-normal"
          leftIcon={<Search className="h-3.5 w-3.5 text-[var(--notme-text-muted)]" aria-hidden="true" />}
          shortcut="Ctrl K"
          onClick={() => setPaletteOpen(true)}
        >
          Search
        </NotmeButton>

        <NotmeButton
          variant={activeTab?.kind === "inbox" ? "subtle" : "ghost"}
          size="sm"
          className="h-7 w-full justify-start px-2 font-normal"
          leftIcon={<Inbox className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => openSpecialTab("inbox", "Inbox")}
        >
          Inbox
        </NotmeButton>

        <NotmeButton
          data-testid="sidebar-journal-btn"
          variant="ghost"
          size="sm"
          className="h-7 w-full justify-start px-2 font-normal"
          leftIcon={<CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => void handleOpenTodayJournal()}
        >
          Jurnal Hari Ini
        </NotmeButton>

        <NotmeButton
          data-testid="sidebar-collections-btn"
          variant={activeTab?.kind === "collection" ? "subtle" : "ghost"}
          size="sm"
          className="h-7 w-full justify-start px-2 font-normal"
          leftIcon={<FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => openSpecialTab("collection", "Smart Collections", "favorites")}
        >
          Collections
        </NotmeButton>

        <NotmeButton
          data-testid="sidebar-templates-btn"
          variant="ghost"
          size="sm"
          className="h-7 w-full justify-start px-2 font-normal"
          leftIcon={<LayoutTemplate className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => setTemplateGalleryOpen(true)}
        >
          Templates
        </NotmeButton>
      </div>

      {/* Scrollable Sections */}
      <NotmeScrollArea className="mt-1 min-h-0 flex-1">
        {favorites.length > 0 && (
          <div className="mb-1">
            <div className="px-2 pb-0.5 pt-2 text-[10px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
              FAVORITES
            </div>
            <div className="flex flex-col gap-0.5">
              {favorites.map((fav) => (
                <NotmeButton
                  key={fav.id}
                  variant={fav.id === activePageId ? "subtle" : "ghost"}
                  size="sm"
                  className="h-7 w-full justify-start px-2 font-normal"
                  leftIcon={<Star className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                  onClick={() => openPageInTab(fav.id, fav.title)}
                >
                  <span className="truncate">{fav.title}</span>
                </NotmeButton>
              ))}
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between px-2 pb-0.5 pt-2">
            <span className="text-[10px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
              PAGES
            </span>
            <NotmeButton
              data-testid="sidebar-new-page"
              variant="ghost"
              size="icon-sm"
              className="h-5 w-5"
              aria-label="Halaman baru"
              onClick={() => void handleCreatePage(null)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            </NotmeButton>
          </div>

          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={(e) => void handleDragEnd(e)}
          >
            <SortableContext items={pages.map((p) => p.id)} strategy={verticalListSortingStrategy}>
              <div className="flex flex-col gap-0.5">
                {tree.map((node) => (
                  <SortableTreeItem
                    key={node.id}
                    node={node}
                    depth={0}
                    activePageId={activePageId}
                    expandedIds={expandedIds}
                    onSelect={(p) => openPageInTab(p.id, p.title)}
                    onToggleExpand={toggleExpand}
                    onCreateChild={(parentId) => void handleCreatePage(parentId)}
                    onRequestMove={(p) => setMovingPage(p)}
                    onOpenNewTab={(p) => openPageInTab(p.id, p.title, true)}
                    onOpenSplit={(p) => toggleSplitPane(p.id)}
                    onToggleFavorite={(p) => void handleToggleFavorite(p)}
                    onTrash={(p) => void handleTrashPage(p)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          <div className="mt-1">
            <NotmeButton
              variant={activeTab?.kind === "graph" ? "subtle" : "ghost"}
              size="md"
              className="h-8 w-full justify-start px-2.5 font-normal"
              leftIcon={<Network className="h-4 w-4 shrink-0" aria-hidden="true" />}
              onClick={() => openSpecialTab("graph", "Graph")}
            >
              Graph View
            </NotmeButton>
          </div>
        </div>
      </NotmeScrollArea>

      {/* Bottom Utility */}
      <div className="mt-1 flex flex-col gap-0.5 border-t border-[var(--notme-border)] pt-1.5">
        <NotmeButton
          data-testid="sidebar-trash-btn"
          variant={activeTab?.kind === "trash" ? "subtle" : "ghost"}
          size="sm"
          className="h-7 w-full justify-start px-2 font-normal"
          leftIcon={<Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          onClick={() => openSpecialTab("trash", "Trash")}
        >
          <span className="flex-1 text-left">Trash</span>
          {trashedPages.length > 0 && (
            <NotmeBadge variant="neutral">{trashedPages.length}</NotmeBadge>
          )}
        </NotmeButton>

        <NotmeButton
          data-testid="sidebar-settings-btn"
          variant="ghost"
          size="sm"
          className="h-7 w-full justify-start px-2 font-normal"
          leftIcon={<Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
          onClick={() => setSettingsOpen(true)}
        >
          Settings
        </NotmeButton>
      </div>

      {/* Create Workspace Modal */}
      <NotmeModal
        open={newWsModalOpen}
        onOpenChange={setNewWsModalOpen}
        title="Buat workspace baru"
        description="Semua data tersimpan lokal di perangkat ini."
        footer={
          <>
            <NotmeButton variant="secondary" onClick={() => setNewWsModalOpen(false)}>
              Batal
            </NotmeButton>
            <NotmeButton variant="primary" onClick={() => void handleCreateWorkspace()}>
              Buat
            </NotmeButton>
          </>
        }
      >
        <NotmeInput
          label="Nama Workspace"
          placeholder="Mis. Riset, Kantor, Proyek..."
          value={newWsName}
          onChange={(e) => setNewWsName(e.target.value)}
          autoFocus
        />
      </NotmeModal>

      {/* Move Page / Nested Reparenting Modal */}
      <NotmeModal
        open={Boolean(movingPage)}
        onOpenChange={(open) => {
          if (!open) setMovingPage(null);
        }}
        title={movingPage ? `Pindahkan "${movingPage.title}"` : "Pindahkan Halaman"}
        description="Pilih halaman induk tujuan atau letakkan di tingkat root workspace."
        footer={
          <NotmeButton variant="secondary" onClick={() => setMovingPage(null)}>
            Batal
          </NotmeButton>
        }
      >
        {movingPage && (
          <NotmeScrollArea className="max-h-[280px]">
            <div data-testid="move-page-modal" className="flex flex-col gap-1.5">
              <NotmeButton
                variant={movingPage.parentId === null ? "subtle" : "secondary"}
                className="justify-start"
                onClick={() => void handleMoveToParent(movingPage, null)}
              >
                <Folder className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Root Workspace (Tingkat Atas)</span>
              </NotmeButton>
              {(() => {
                const blocked = collectSubtreeIds(pages, movingPage.id);
                return pages
                  .filter((candidate) => !blocked.has(candidate.id))
                  .map((candidate) => (
                    <NotmeButton
                      key={candidate.id}
                      variant={movingPage.parentId === candidate.id ? "subtle" : "ghost"}
                      className="justify-start"
                      onClick={() => void handleMoveToParent(movingPage, candidate.id)}
                    >
                      {renderPageIcon(candidate.icon)}
                      <span className="truncate">{candidate.title}</span>
                    </NotmeButton>
                  ));
              })()}
            </div>
          </NotmeScrollArea>
        )}
      </NotmeModal>
    </aside>
  );
}
