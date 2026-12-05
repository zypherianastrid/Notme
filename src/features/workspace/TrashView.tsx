import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { FileText, RotateCcw, Search, Trash2 } from "lucide-react";
import {
  NotmeButton,
  NotmeCheckbox,
  NotmeInput,
  NotmeModal,
  NotmeScrollArea,
  notmeToast,
} from "@/components/ui";
import { pageTransitionVariants } from "@/lib/motion";
import { tauriApi, type PageSummary } from "@/lib/tauri-api";
import { useWorkspaceStore } from "@/stores";

export function TrashView() {
  const queryClient = useQueryClient();
  const { activeWorkspaceId, pages, trashedPages, setPages, upsertPageSummary } = useWorkspaceStore();
  const [query, setQuery] = useState("");
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return trashedPages;
    return trashedPages.filter((p) => p.title.toLowerCase().includes(q));
  }, [trashedPages, query]);

  const selectedList = useMemo(
    () => filtered.filter((p) => selectedIds[p.id]).map((p) => p.id),
    [filtered, selectedIds]
  );

  const handleRestore = async (page: PageSummary) => {
    if (busy) return;
    setBusy(true);
    try {
      const restored = await tauriApi.restorePage(page.id);
      upsertPageSummary({
        ...page,
        isTrashed: false,
        trashedAt: null,
        updatedAt: restored.updatedAt,
      });
      setSelectedIds((prev) => {
        const next = { ...prev };
        delete next[page.id];
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
      notmeToast.success({ title: "Halaman dipulihkan", description: page.title });
    } catch (err) {
      notmeToast.error({
        title: "Gagal memulihkan halaman",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkRestore = async () => {
    if (busy || selectedList.length === 0) return;
    setBusy(true);
    try {
      for (const id of selectedList) {
        const target = trashedPages.find((p) => p.id === id);
        if (!target) continue;
        const restored = await tauriApi.restorePage(target.id);
        upsertPageSummary({
          ...target,
          isTrashed: false,
          trashedAt: null,
          updatedAt: restored.updatedAt,
        });
      }
      setSelectedIds({});
      void queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
      notmeToast.success({ title: `${selectedList.length} halaman dipulihkan` });
    } catch (err) {
      notmeToast.error({
        title: "Gagal memulihkan sebagian halaman",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (busy || selectedList.length === 0) return;
    setBusy(true);
    try {
      for (const id of selectedList) {
        await tauriApi.deletePagePermanently(id);
      }
      const idSet = new Set(selectedList);
      const count = selectedList.length;
      setPages(
        pages,
        trashedPages.filter((p) => !idSet.has(p.id))
      );
      setSelectedIds({});
      setConfirmDeleteOpen(false);
      void queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
      notmeToast.info({ title: `${count} halaman dihapus permanen` });
    } catch (err) {
      notmeToast.error({
        title: "Gagal menghapus permanen",
        description: err instanceof Error ? err.message : "Periksa penyimpanan lokal.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <NotmeScrollArea className="h-full flex-1 bg-[var(--notme-bg-app)]">
      <motion.div
        data-testid="trash-view"
        variants={pageTransitionVariants}
        initial="hidden"
        animate="visible"
        className="relative mx-auto flex min-h-full w-full max-w-[820px] flex-col px-14 py-9"
      >
        <h1 className="m-0 mb-1.5 text-[32px] font-semibold tracking-tight text-[var(--notme-text-primary)]">
          Sampah
        </h1>
        <p className="m-0 mb-5 text-sm text-[var(--notme-text-muted)]">
          Halaman dihapus permanen otomatis setelah 30 hari.
        </p>

        <NotmeInput
          placeholder="Cari di sampah..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
          containerClassName="mb-4"
        />

        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-[12px] border border-dashed border-[var(--notme-border)] py-16 text-center">
            <Trash2 className="mb-3 h-8 w-8 text-[var(--notme-text-muted)]" aria-hidden="true" />
            <div className="text-sm font-medium text-[var(--notme-text-primary)]">
              Sampah kosong
            </div>
            <div className="mt-1 text-xs text-[var(--notme-text-muted)]">
              Halaman yang Anda hapus akan muncul di sini untuk dipulihkan.
            </div>
          </div>
        ) : (
          <div className="border-t border-[var(--notme-border)]">
            {filtered.map((item) => {
              const checked = Boolean(selectedIds[item.id]);
              return (
                <div
                  key={item.id}
                  className="flex h-14 items-center gap-3.5 border-b border-[var(--notme-border)] px-3 transition-colors"
                  style={{
                    backgroundColor: checked ? "var(--notme-accent-tint)" : "transparent",
                  }}
                >
                  <NotmeCheckbox
                    checked={checked}
                    onCheckedChange={(v) =>
                      setSelectedIds((prev) => ({ ...prev, [item.id]: v === true }))
                    }
                  />
                  <FileText className="h-4 w-4 shrink-0 text-[var(--notme-text-muted)]" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-[var(--notme-text-primary)]">
                      {item.title}
                    </div>
                  </div>
                  <NotmeButton
                    variant="secondary"
                    size="sm"
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => void handleRestore(item)}
                  >
                    Pulihkan
                  </NotmeButton>
                </div>
              );
            })}
          </div>
        )}

        {selectedList.length > 0 && (
          <div className="sticky bottom-6 mt-6 flex items-center gap-3 self-center rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] py-2 pl-4 pr-2 shadow-[var(--notme-shadow-md)]">
            <span className="text-sm font-medium text-[var(--notme-text-primary)]">
              {selectedList.length} dipilih
            </span>
            <NotmeButton
              variant="primary"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => void handleBulkRestore()}
            >
              Pulihkan
            </NotmeButton>
            <NotmeButton
              data-testid="trash-bulk-delete-btn"
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setConfirmDeleteOpen(true)}
            >
              Hapus permanen
            </NotmeButton>
          </div>
        )}

        <NotmeModal
          open={confirmDeleteOpen}
          onOpenChange={setConfirmDeleteOpen}
          title="Hapus halaman secara permanen?"
          description="Tindakan ini tidak dapat dibatalkan dan akan menghapus halaman terpilih beserta riwayatnya dari SQLite."
          maxWidthClassName="max-w-[440px]"
          footer={
            <div className="flex justify-end gap-2">
              <NotmeButton variant="secondary" onClick={() => setConfirmDeleteOpen(false)}>
                Batal
              </NotmeButton>
              <NotmeButton
                data-testid="trash-confirm-delete-btn"
                variant="danger"
                onClick={() => void handleBulkDelete()}
              >
                Ya, Hapus Permanen ({selectedList.length})
              </NotmeButton>
            </div>
          }
        >
          <div data-testid="trash-confirm-delete-modal" className="text-sm text-[var(--notme-text-muted)]">
            {selectedList.length} halaman terpilih akan dihapus selamanya dari workspace.
          </div>
        </NotmeModal>
      </motion.div>
    </NotmeScrollArea>
  );
}
