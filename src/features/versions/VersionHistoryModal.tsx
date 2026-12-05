import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock, History, Plus, RotateCcw } from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeModal,
  NotmeScrollArea,
  notmeToast,
} from "@/components/ui";
import { tauriApi, type Page, type Snapshot } from "@/lib/tauri-api";

interface VersionHistoryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  page: Page | null;
  onRestored: (restoredPage: Page) => void;
}

interface DiffLine {
  kind: "removed" | "added" | "same";
  text: string;
}

function buildLineDiff(snapshotText: string, currentText: string): DiffLine[] {
  const oldLines = snapshotText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const newLines = currentText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const oldSet = new Set(oldLines);
  const newSet = new Set(newLines);
  const diff: DiffLine[] = [];

  for (const line of oldLines) {
    if (!newSet.has(line)) {
      diff.push({ kind: "removed", text: line });
    } else {
      diff.push({ kind: "same", text: line });
    }
  }
  for (const line of newLines) {
    if (!oldSet.has(line)) {
      diff.push({ kind: "added", text: line });
    }
  }

  return diff;
}

function formatSnapshotTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function VersionHistoryModal({
  open,
  onOpenChange,
  page,
  onRestored,
}: VersionHistoryModalProps) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const { data: snapshots = [] } = useQuery({
    queryKey: ["snapshots", page?.id],
    queryFn: () => (page ? tauriApi.listSnapshots(page.id) : Promise.resolve([])),
    enabled: Boolean(open && page?.id),
  });

  useEffect(() => {
    if (!open) return;
    if (snapshots.length > 0 && (!selectedId || !snapshots.some((s) => s.id === selectedId))) {
      setSelectedId(snapshots[0].id);
    }
  }, [open, snapshots, selectedId]);

  const selectedSnapshot: Snapshot | null = useMemo(
    () => snapshots.find((s) => s.id === selectedId) ?? snapshots[0] ?? null,
    [snapshots, selectedId]
  );

  const diffLines = useMemo(() => {
    if (!page || !selectedSnapshot) return [];
    return buildLineDiff(selectedSnapshot.plainText, page.plainText);
  }, [page, selectedSnapshot]);

  const handleCreateSnapshot = async () => {
    if (!page) return;
    setBusy(true);
    try {
      const created = await tauriApi.createSnapshot({
        pageId: page.id,
        summary: "Snapshot manual",
      });
      await queryClient.invalidateQueries({ queryKey: ["snapshots", page.id] });
      setSelectedId(created.id);
      notmeToast.success({
        title: "Snapshot tersimpan",
        description: `Versi "${page.title}" ditambahkan ke riwayat lokal.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    if (!page || !selectedSnapshot) return;
    setBusy(true);
    try {
      const restored = await tauriApi.restoreSnapshot(selectedSnapshot.id);
      await queryClient.invalidateQueries({ queryKey: ["page", page.id] });
      await queryClient.invalidateQueries({ queryKey: ["snapshots", page.id] });
      onRestored(restored);
      onOpenChange(false);
      notmeToast.success({
        title: "Versi berhasil dipulihkan",
        description: `Halaman dikembalikan ke snapshot ${formatSnapshotTime(selectedSnapshot.createdAt)}.`,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <NotmeModal
      open={open}
      onOpenChange={onOpenChange}
      maxWidthClassName="max-w-[820px]"
      contentClassName="p-0 overflow-hidden"
      title={undefined}
      hideCloseButton
    >
      <div
        data-testid="version-history-modal"
        className="flex h-[520px] flex-col md:flex-row bg-[var(--notme-bg-elevated)]"
      >
        {/* Left: Diff Preview matching Versions.dc.html */}
        <div className="flex min-w-0 flex-1 flex-col p-6">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-[var(--notme-text-muted)]">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {selectedSnapshot
                  ? `Pratinjau perbandingan · ${formatSnapshotTime(selectedSnapshot.createdAt)} vs sekarang`
                  : "Belum ada snapshot untuk dibandingkan"}
              </span>
            </div>
            <NotmeBadge variant="accent">Local Snapshots</NotmeBadge>
          </div>

          <h2 className="mb-4 text-2xl font-bold tracking-tight text-[var(--notme-text-primary)]">
            {selectedSnapshot?.title ?? page?.title ?? "Riwayat Versi"}
          </h2>

          <NotmeScrollArea className="flex-1 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-app)] p-4">
            {!selectedSnapshot ? (
              <div className="flex h-full flex-col items-center justify-center py-12 text-center text-sm text-[var(--notme-text-muted)]">
                Belum ada riwayat versi tersimpan. Klik &ldquo;Buat Snapshot&rdquo; untuk menyimpan versi saat ini.
              </div>
            ) : diffLines.length === 0 ? (
              <div className="text-sm text-[var(--notme-text-muted)]">
                Konten snapshot ini identik dengan versi halaman saat ini.
              </div>
            ) : (
              <div className="flex flex-col gap-2 text-sm leading-relaxed">
                {diffLines.map((line, idx) => (
                  <p
                    key={`${line.kind}-${idx}`}
                    className={
                      line.kind === "removed"
                        ? "m-0 rounded-[8px] bg-[var(--notme-danger-bg)] px-2.5 py-1.5 text-[var(--notme-danger-text)] line-through"
                        : line.kind === "added"
                          ? "m-0 rounded-[8px] bg-[var(--notme-success-bg)] px-2.5 py-1.5 text-[var(--notme-success-text)]"
                          : "m-0 rounded-[8px] px-2.5 py-1.5 text-[var(--notme-text-secondary)]"
                    }
                  >
                    {line.text}
                  </p>
                ))}
              </div>
            )}
          </NotmeScrollArea>
        </div>

        {/* Right: Version Timeline Sidebar */}
        <div className="flex w-full shrink-0 flex-col border-t border-[var(--notme-border)] bg-[var(--notme-bg-sidebar)] p-4 md:w-[290px] md:border-l md:border-t-0">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>RIWAYAT VERSI</span>
            </div>
            <NotmeButton
              data-testid="create-snapshot-btn"
              variant="secondary"
              size="sm"
              disabled={busy || !page}
              leftIcon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => void handleCreateSnapshot()}
            >
              Buat Snapshot
            </NotmeButton>
          </div>

          <NotmeScrollArea className="flex-1 pr-1">
            <div className="flex flex-col gap-1.5">
              {snapshots.map((snap) => {
                const isSelected = snap.id === selectedSnapshot?.id;
                return (
                  <NotmeButton
                    key={snap.id}
                    data-testid="snapshot-item"
                    variant={isSelected ? "subtle" : "ghost"}
                    className="h-auto w-full flex-col items-start justify-start rounded-[10px] px-3 py-2.5 text-left"
                    onClick={() => setSelectedId(snap.id)}
                  >
                    <span className="text-[13px] font-semibold text-[var(--notme-text-primary)]">
                      {formatSnapshotTime(snap.createdAt)}
                    </span>
                    <span className="mt-0.5 text-[11px] font-normal text-[var(--notme-text-muted)]">
                      {snap.summary}
                    </span>
                  </NotmeButton>
                );
              })}
            </div>
          </NotmeScrollArea>

          <div className="mt-3 flex flex-col gap-2 border-t border-[var(--notme-border)] pt-3">
            <NotmeButton
              data-testid="restore-snapshot-btn"
              variant="primary"
              className="w-full"
              disabled={busy || !selectedSnapshot}
              leftIcon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void handleRestore()}
            >
              Pulihkan versi ini
            </NotmeButton>
            <NotmeButton
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => onOpenChange(false)}
            >
              Tutup
            </NotmeButton>
          </div>
        </div>
      </div>
    </NotmeModal>
  );
}
