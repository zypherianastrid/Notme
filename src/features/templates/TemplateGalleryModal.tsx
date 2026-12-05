import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { FilePlus2, LayoutTemplate, Sparkles } from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeModal, NotmeScrollArea, notmeToast } from "@/components/ui";
import { tauriApi } from "@/lib/tauri-api";
import { loadAllTemplates, saveCustomTemplate, type NotmeTemplate } from "@/lib/templates";
import { useCommandStore, useWorkspaceStore } from "@/stores";

export function TemplateGalleryModal() {
  const queryClient = useQueryClient();
  const { templateGalleryOpen, setTemplateGalleryOpen } = useCommandStore();
  const { activeWorkspaceId, tabs, activeTabId, upsertPageSummary, openPageInTab } =
    useWorkspaceStore();
  const [templates, setTemplates] = useState<NotmeTemplate[]>(() => loadAllTemplates());
  const [busy, setBusy] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];

  const handleUseTemplate = async (tpl: NotmeTemplate) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    try {
      const created = await tauriApi.createPage({
        workspaceId: activeWorkspaceId,
        title: tpl.name,
        icon: tpl.icon,
        contentJson: JSON.stringify(tpl.content),
        plainText: tpl.plainText,
      });
      upsertPageSummary({
        id: created.id,
        workspaceId: created.workspaceId,
        parentId: created.parentId,
        title: created.title,
        icon: created.icon,
        isFavorite: created.isFavorite,
        isTrashed: created.isTrashed,
        trashedAt: created.trashedAt,
        sortOrder: created.sortOrder,
        updatedAt: created.updatedAt,
      });
      await queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
      openPageInTab(created.id, created.title);
      setTemplateGalleryOpen(false);
      notmeToast.success({
        title: "Halaman dibuat dari template",
        description: tpl.name,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCurrentAsTemplate = async () => {
    if (!activeTab?.pageId) return;
    setBusy(true);
    try {
      const page = await tauriApi.getPage(activeTab.pageId);
      let parsedContent = {
        type: "doc",
        content: [{ type: "paragraph", content: [{ type: "text", text: page.plainText }] }],
      };
      try {
        if (page.contentJson && page.contentJson !== "{}") {
          parsedContent = JSON.parse(page.contentJson);
        }
      } catch {
        // fallback cleanly
      }
      saveCustomTemplate({
        name: page.title,
        category: "Kustom",
        description: "Template tersimpan secara offline dari halaman Anda.",
        icon: page.icon ?? "📌",
        content: parsedContent,
        plainText: page.plainText,
      });
      setTemplates(loadAllTemplates());
      notmeToast.success({
        title: "Disimpan sebagai template offline",
        description: page.title,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <NotmeModal
      open={templateGalleryOpen}
      onOpenChange={setTemplateGalleryOpen}
      maxWidthClassName="max-w-[700px]"
      title={
        <div className="flex items-center gap-2">
          <LayoutTemplate className="h-5 w-5 text-[var(--notme-accent)]" aria-hidden="true" />
          <span>Galeri Template Offline</span>
        </div>
      }
      description="Mulai halaman baru secara instan dari template terstruktur atau simpan halaman aktif."
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <NotmeButton
            data-testid="save-as-template-btn"
            variant="secondary"
            size="sm"
            disabled={busy || !activeTab?.pageId}
            leftIcon={<Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => void handleSaveCurrentAsTemplate()}
          >
            Simpan halaman ini sebagai template
          </NotmeButton>
          <NotmeButton variant="ghost" size="sm" onClick={() => setTemplateGalleryOpen(false)}>
            Tutup
          </NotmeButton>
        </div>
      }
    >
      <NotmeScrollArea className="h-[360px] pr-1">
        <div data-testid="template-gallery-modal" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              data-testid={`template-card-${tpl.id}`}
              className="flex flex-col justify-between rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] p-4"
            >
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{tpl.icon}</span>
                    <span className="font-semibold text-[var(--notme-text-primary)]">{tpl.name}</span>
                  </div>
                  <NotmeBadge variant={tpl.isCustom ? "success" : "neutral"}>
                    {tpl.category}
                  </NotmeBadge>
                </div>
                <p className="m-0 text-xs leading-relaxed text-[var(--notme-text-muted)]">
                  {tpl.description}
                </p>
              </div>
              <div className="mt-3">
                <NotmeButton
                  data-testid={`use-template-${tpl.id}`}
                  variant="subtle"
                  size="sm"
                  disabled={busy}
                  leftIcon={<FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />}
                  onClick={() => void handleUseTemplate(tpl)}
                >
                  Gunakan template
                </NotmeButton>
              </div>
            </div>
          ))}
        </div>
      </NotmeScrollArea>
    </NotmeModal>
  );
}
