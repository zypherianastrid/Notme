import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Hash, Plus, Smile, X } from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeInput, NotmePopover } from "@/components/ui";
import { tauriApi, type PageSummary } from "@/lib/tauri-api";
import { useWorkspaceStore } from "@/stores";

const PAGE_EMOJIS = ["📝", "🚀", "📌", "💡", "📚", "🧪", "🎯", "calendar", "⚡", "🗂️", "🔒", "✨"];
const TAG_COLORS = ["#4F46E5", "#0F766E", "#BE185D", "#C2410C", "#0369A1"];

export function PageIconPicker({
  pageId,
  currentIcon,
  onUpdated,
}: {
  pageId: string;
  currentIcon: string | null;
  onUpdated: (summary: PageSummary) => void;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const selectIcon = async (icon: string) => {
    const updated = await tauriApi.updatePage({ id: pageId, icon });
    onUpdated({
      id: updated.id,
      workspaceId: updated.workspaceId,
      parentId: updated.parentId,
      title: updated.title,
      icon: updated.icon,
      kind: updated.kind,
      isFavorite: updated.isFavorite,
      isTrashed: updated.isTrashed,
      trashedAt: updated.trashedAt,
      sortOrder: updated.sortOrder,
      updatedAt: updated.updatedAt,
    });
    void queryClient.invalidateQueries({ queryKey: ["page", pageId] });
    setOpen(false);
  };

  const isCalendar = currentIcon === "calendar" || currentIcon === "📅";
  const hasEmoji = Boolean(currentIcon && !isCalendar && !/^[a-z0-9_-]+$/i.test(currentIcon));

  return (
    <NotmePopover
      open={open}
      onOpenChange={setOpen}
      trigger={
        <NotmeButton
          data-testid="page-icon-picker-trigger"
          variant="ghost"
          size="icon-sm"
          className="-ml-1 h-6 w-6 text-sm"
          aria-label="Pilih ikon halaman"
        >
          {isCalendar ? (
            <CalendarDays className="h-3.5 w-3.5 text-[var(--notme-text-muted)]" aria-hidden="true" />
          ) : hasEmoji ? (
            <span>{currentIcon}</span>
          ) : (
            <Smile className="h-3.5 w-3.5 text-[var(--notme-text-muted)]" aria-hidden="true" />
          )}
        </NotmeButton>
      }
    >
      <div data-testid="page-icon-picker-popover" className="w-52">
        <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
          IKON HALAMAN
        </div>
        <div className="grid grid-cols-6 gap-1">
          {PAGE_EMOJIS.map((emoji) => (
            <NotmeButton
              key={emoji}
              variant={currentIcon === emoji ? "subtle" : "ghost"}
              size="icon-sm"
              className="text-base"
              onClick={() => void selectIcon(emoji)}
            >
              {emoji === "calendar" ? (
                <CalendarDays className="h-4 w-4 text-[var(--notme-text-muted)]" aria-hidden="true" />
              ) : (
                emoji
              )}
            </NotmeButton>
          ))}
        </div>
      </div>
    </NotmePopover>
  );
}

export function PageTagPicker({ pageId }: { pageId: string }) {
  const queryClient = useQueryClient();
  const { activeWorkspaceId } = useWorkspaceStore();
  const [newTagName, setNewTagName] = useState("");
  const [open, setOpen] = useState(false);

  const { data: workspaceTags = [] } = useQuery({
    queryKey: ["workspace-tags", activeWorkspaceId],
    queryFn: () =>
      activeWorkspaceId ? tauriApi.listTags(activeWorkspaceId) : Promise.resolve([]),
    enabled: Boolean(activeWorkspaceId),
  });

  const { data: pageTags = [] } = useQuery({
    queryKey: ["page-tags", pageId],
    queryFn: () => tauriApi.listPageTags(pageId),
  });

  const assignTag = async (tagId: string) => {
    await tauriApi.assignPageTag(pageId, tagId);
    void queryClient.invalidateQueries({ queryKey: ["page-tags", pageId] });
  };

  const removeTag = async (tagId: string) => {
    await tauriApi.removePageTag(pageId, tagId);
    void queryClient.invalidateQueries({ queryKey: ["page-tags", pageId] });
  };

  const handleCreateAndAssign = async () => {
    if (!activeWorkspaceId || !newTagName.trim()) return;
    const color = TAG_COLORS[workspaceTags.length % TAG_COLORS.length];
    const created = await tauriApi.createTag({
      workspaceId: activeWorkspaceId,
      name: newTagName.trim(),
      color,
    });
    await tauriApi.assignPageTag(pageId, created.id);
    setNewTagName("");
    void queryClient.invalidateQueries({ queryKey: ["workspace-tags", activeWorkspaceId] });
    void queryClient.invalidateQueries({ queryKey: ["page-tags", pageId] });
  };

  const assignedIds = new Set(pageTags.map((t) => t.id));

  return (
    <div data-testid="page-tags-bar" className="flex flex-wrap items-center gap-1.5">
      {pageTags.map((tag) => (
        <NotmeBadge
          key={tag.id}
          variant="outline"
          className="gap-1 pr-1"
          icon={<Hash className="h-3 w-3" style={{ color: tag.color }} aria-hidden="true" />}
        >
          <span>{tag.name}</span>
          <NotmeButton
            variant="ghost"
            size="icon-sm"
            aria-label={`Hapus tag ${tag.name}`}
            className="h-4 w-4 p-0"
            onClick={() => void removeTag(tag.id)}
          >
            <X className="h-2.5 w-2.5" aria-hidden="true" />
          </NotmeButton>
        </NotmeBadge>
      ))}

      <NotmePopover
        open={open}
        onOpenChange={setOpen}
        trigger={
          <NotmeButton
            data-testid="add-tag-trigger"
            variant="ghost"
            size="sm"
            className="-ml-1.5 h-6 px-1.5 text-xs text-[var(--notme-text-muted)]"
            leftIcon={<Plus className="h-3 w-3" aria-hidden="true" />}
          >
            Tag
          </NotmeButton>
        }
      >
        <div className="flex w-56 flex-col gap-2">
          <div className="text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
            TAG DOKUMEN
          </div>
          <div className="flex gap-1.5">
            <NotmeInput
              data-testid="new-tag-input"
              inputSize="sm"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void handleCreateAndAssign();
                }
              }}
              placeholder="Tag baru..."
              className="flex-1"
            />
            <NotmeButton
              data-testid="new-tag-submit"
              variant="primary"
              size="sm"
              onClick={() => void handleCreateAndAssign()}
            >
              Tambah
            </NotmeButton>
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {workspaceTags.map((tag) => {
              const active = assignedIds.has(tag.id);
              return (
                <NotmeButton
                  key={tag.id}
                  variant={active ? "subtle" : "secondary"}
                  size="sm"
                  className="h-6 px-2 text-xs"
                  onClick={() => void (active ? removeTag(tag.id) : assignTag(tag.id))}
                >
                  #{tag.name}
                </NotmeButton>
              );
            })}
          </div>
        </div>
      </NotmePopover>
    </div>
  );
}
