import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Eye } from "lucide-react";
import { NotmeBadge, NotmeButton, NotmeModal, NotmeScrollArea } from "@/components/ui";
import { tauriApi } from "@/lib/tauri-api";
import { useCommandStore, useWorkspaceStore } from "@/stores";

export function PeekPageModal() {
  const { peekPageId, setPeekPageId } = useCommandStore();
  const { openPageInTab } = useWorkspaceStore();

  const { data: peekPage } = useQuery({
    queryKey: ["page", peekPageId],
    queryFn: () => (peekPageId ? tauriApi.getPage(peekPageId) : Promise.resolve(null)),
    enabled: Boolean(peekPageId),
  });

  const { data: peekTags = [] } = useQuery({
    queryKey: ["page-tags", peekPageId],
    queryFn: () => (peekPageId ? tauriApi.listPageTags(peekPageId) : Promise.resolve([])),
    enabled: Boolean(peekPageId),
  });

  return (
    <NotmeModal
      open={Boolean(peekPageId)}
      onOpenChange={(open) => {
        if (!open) setPeekPageId(null);
      }}
      maxWidthClassName="max-w-[640px]"
      title={
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-[var(--notme-accent)]" aria-hidden="true" />
          <span>{peekPage?.title ?? "Pratinjau Halaman"}</span>
        </div>
      }
      description="Pratinjau cepat tanpa meninggalkan dokumen yang sedang dibuka."
      footer={
        peekPage && (
          <div className="flex w-full items-center justify-end gap-2">
            <NotmeButton variant="ghost" size="sm" onClick={() => setPeekPageId(null)}>
              Tutup
            </NotmeButton>
            <NotmeButton
              data-testid="peek-open-tab-btn"
              variant="primary"
              size="sm"
              rightIcon={<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => {
                openPageInTab(peekPage.id, peekPage.title);
                setPeekPageId(null);
              }}
            >
              Buka di Tab Utama
            </NotmeButton>
          </div>
        )
      }
    >
      <div data-testid="peek-page-modal" className="flex flex-col gap-3">
        {peekTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {peekTags.map((tag) => (
              <NotmeBadge key={tag.id} variant="accent">
                #{tag.name}
              </NotmeBadge>
            ))}
          </div>
        )}
        <NotmeScrollArea className="h-[260px] rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] p-4">
          <p className="m-0 whitespace-pre-wrap text-sm leading-relaxed text-[var(--notme-text-primary)]">
            {peekPage?.plainText || "Halaman ini belum memiliki konten teks."}
          </p>
        </NotmeScrollArea>
      </div>
    </NotmeModal>
  );
}
