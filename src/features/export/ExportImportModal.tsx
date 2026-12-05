import { useState, type DragEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Braces,
  Code2,
  Download,
  FileText,
  FileUp,
  Upload,
} from "lucide-react";
import {
  NotmeButton,
  NotmeCheckbox,
  NotmeFilePicker,
  NotmeModal,
  notmeToast,
} from "@/components/ui";
import {
  pageToHtml,
  pageToMarkdown,
  parseJsonBackupImport,
  parseMarkdownImport,
  printHtmlAsPdf,
  saveTextExport,
  workspaceToJsonBackup,
} from "@/lib/export-import";
import { tauriApi } from "@/lib/tauri-api";
import { useCommandStore, useWorkspaceStore } from "@/stores";

type ExportFormat = "markdown" | "json" | "pdf" | "html";

const FORMAT_CARDS: {
  id: ExportFormat;
  label: string;
  desc: string;
  Icon: typeof FileText;
}[] = [
  {
    id: "markdown",
    label: "Markdown (.md)",
    desc: "Teks polos, kompatibel luas",
    Icon: FileText,
  },
  {
    id: "json",
    label: "JSON Backup",
    desc: "Seluruh workspace + metadata",
    Icon: Braces,
  },
  {
    id: "pdf",
    label: "PDF",
    desc: "Siap dibagikan atau dicetak",
    Icon: FileText,
  },
  {
    id: "html",
    label: "HTML",
    desc: "Halaman web mandiri",
    Icon: Code2,
  },
];

export function ExportImportModal() {
  const queryClient = useQueryClient();
  const { exportImportOpen, setExportImportOpen } = useCommandStore();
  const {
    activeWorkspaceId,
    workspaces,
    tabs,
    activeTabId,
    pages,
    upsertPageSummary,
    openPageInTab,
  } = useWorkspaceStore();

  const [format, setFormat] = useState<ExportFormat>("markdown");
  const [includeSubPages, setIncludeSubPages] = useState(true);
  const [includeAttachments, setIncludeAttachments] = useState(true);
  const [includeHistory, setIncludeHistory] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [busy, setBusy] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) ?? tabs[0];
  const targetPageId = activeTab?.pageId ?? pages[0]?.id ?? null;

  const { data: activePage } = useQuery({
    queryKey: ["page", targetPageId],
    queryFn: () => (targetPageId ? tauriApi.getPage(targetPageId) : Promise.resolve(null)),
    enabled: Boolean(exportImportOpen && targetPageId),
  });

  const handleExport = async () => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    try {
      const workspace = workspaces.find((w) => w.id === activeWorkspaceId) ?? null;
      const slugBase = (activePage?.title ?? workspace?.name ?? "notme-export")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "notme-export";

      if (format === "json") {
        // [OPTIMASI-#6] Manfaatkan cache React Query & batasi konkurensi fetch untuk menghindari banjir IPC SQLite
        const fullPages: Awaited<ReturnType<typeof tauriApi.getPage>>[] = [];
        for (let i = 0; i < pages.length; i += 10) {
          const slice = pages.slice(i, i + 10);
          const batch = await Promise.all(
            slice.map((p) =>
              queryClient.fetchQuery({
                queryKey: ["page", p.id],
                queryFn: () => tauriApi.getPage(p.id),
                staleTime: 60_000,
              })
            )
          );
          fullPages.push(...batch);
        }
        const databases = await tauriApi.listDatabases(activeWorkspaceId);
        const snapshots =
          includeHistory && activePage
            ? await tauriApi.listSnapshots(activePage.id)
            : [];
        const jsonContent = workspaceToJsonBackup({
          workspace,
          pages: fullPages,
          databases,
          snapshots,
          includeHistory,
        });
        const saved = await saveTextExport(
          `${slugBase}-backup.json`,
          jsonContent,
          "application/json"
        );
        if (saved) {
          notmeToast.success({
            title: "Backup JSON berhasil diekspor",
            description: `${fullPages.length} halaman diekspor dengan metadata lengkap.`,
          });
        }
        return;
      }

      if (!activePage) {
        notmeToast.warning({
          title: "Tidak ada halaman aktif",
          description: "Buka halaman terlebih dahulu atau pilih format JSON Backup.",
        });
        return;
      }

      const childSummaries = includeSubPages
        ? pages.filter((p) => p.parentId === activePage.id)
        : [];
      const subPages = await Promise.all(childSummaries.map((c) => tauriApi.getPage(c.id)));
      const snapshots = includeHistory ? await tauriApi.listSnapshots(activePage.id) : [];

      if (format === "markdown") {
        const md = pageToMarkdown(activePage, {
          subPages,
          snapshots,
          includeSubPages,
          includeHistory,
        });
        const saved = await saveTextExport(`${slugBase}.md`, md, "text/markdown");
        if (saved) {
          notmeToast.success({
            title: "Ekspor Markdown selesai",
            description: `${slugBase}.md siap digunakan.`,
          });
        }
        return;
      }

      const htmlDoc = pageToHtml(activePage, { subPages, includeSubPages });
      if (format === "html") {
        const saved = await saveTextExport(`${slugBase}.html`, htmlDoc, "text/html");
        if (saved) {
          notmeToast.success({
            title: "Ekspor HTML selesai",
            description: `${slugBase}.html disimpan sebagai halaman web mandiri.`,
          });
        }
        return;
      }

      printHtmlAsPdf(htmlDoc);
      notmeToast.info({
        title: "Dialog cetak PDF dibuka",
        description: `Dokumen "${activePage.title}" siap disimpan sebagai PDF.`,
      });
    } finally {
      setBusy(false);
    }
  };

  const processImportedFiles = async (files: FileList | File[]) => {
    if (!activeWorkspaceId) return;
    setBusy(true);
    try {
      const list = Array.from(files);
      let importedCount = 0;
      let lastCreated: { id: string; title: string } | null = null;

      for (const file of list) {
        const text = await file.text();
        const isJson = file.name.toLowerCase().endsWith(".json");
        const items = isJson
          ? parseJsonBackupImport(text)
          : [parseMarkdownImport(file.name, text)];

        for (const item of items) {
          const created = await tauriApi.createPage({
            workspaceId: activeWorkspaceId,
            title: item.title,
            icon: item.icon,
            contentJson: item.contentJson,
            plainText: item.plainText,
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
          lastCreated = { id: created.id, title: created.title };
          importedCount += 1;
        }
      }

      await queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
      if (lastCreated) {
        openPageInTab(lastCreated.id, lastCreated.title);
      }
      setExportImportOpen(false);
      notmeToast.success({
        title: "Impor berhasil",
        description: `${importedCount} halaman ditambahkan ke workspace aktif.`,
      });
    } catch (err) {
      notmeToast.error({
        title: "Gagal mengimpor file",
        description: err instanceof Error ? err.message : "Format file tidak valid.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void processImportedFiles(e.dataTransfer.files);
    }
  };

  return (
    <NotmeModal
      open={exportImportOpen}
      onOpenChange={setExportImportOpen}
      maxWidthClassName="max-w-[740px]"
      title="Ekspor & Impor"
      description="Pindahkan catatan keluar masuk Notme dalam format terbuka tanpa penguncian vendor."
    >
      <div data-testid="export-import-modal" className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Left: Export Column matching Export.dc.html */}
        <div className="flex flex-col">
          <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
            EKSPOR
          </div>

          <div className="flex flex-col gap-2">
            {FORMAT_CARDS.map(({ id, label, desc, Icon }) => {
              const selected = format === id;
              return (
                <NotmeButton
                  key={id}
                  data-testid={`export-format-${id}`}
                  variant="ghost"
                  className={
                    selected
                      ? "h-auto w-full justify-start gap-3 rounded-[12px] border-[1.5px] border-[var(--notme-accent)] bg-[var(--notme-accent-tint)] px-3.5 py-2.5 text-left"
                      : "h-auto w-full justify-start gap-3 rounded-[12px] border border-[var(--notme-border)] bg-[var(--notme-bg-elevated)] px-3.5 py-2.5 text-left"
                  }
                  onClick={() => setFormat(id)}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      selected ? "text-[var(--notme-accent-text)]" : "text-[var(--notme-text-muted)]"
                    }`}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[var(--notme-text-primary)]">{label}</div>
                    <div className="text-xs font-normal text-[var(--notme-text-muted)]">{desc}</div>
                  </div>
                </NotmeButton>
              );
            })}
          </div>

          <div className="mt-3 flex flex-col gap-2">
            <NotmeCheckbox
              checked={includeSubPages}
              onCheckedChange={(v) => setIncludeSubPages(Boolean(v))}
              label="Sertakan sub-halaman"
            />
            <NotmeCheckbox
              checked={includeAttachments}
              onCheckedChange={(v) => setIncludeAttachments(Boolean(v))}
              label="Sertakan lampiran & blok kode"
            />
            <NotmeCheckbox
              checked={includeHistory}
              onCheckedChange={(v) => setIncludeHistory(Boolean(v))}
              label="Sertakan riwayat versi"
            />
          </div>

          <div className="mt-4 flex items-center justify-between gap-2">
            <NotmeButton
              data-testid="export-now-btn"
              variant="primary"
              disabled={busy}
              leftIcon={<Download className="h-4 w-4" aria-hidden="true" />}
              onClick={() => void handleExport()}
            >
              Ekspor sekarang
            </NotmeButton>
            <span className="text-[11px] text-[var(--notme-text-muted)]">
              {includeAttachments ? "Lampiran disertakan" : "Hanya teks"}
            </span>
          </div>
        </div>

        {/* Right: Import Column matching Export.dc.html */}
        <div className="flex flex-col border-t border-[var(--notme-border)] pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <div className="mb-2 text-[11px] font-semibold tracking-[0.06em] text-[var(--notme-text-muted)]">
            IMPOR
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            className={`flex h-[230px] flex-col items-center justify-center gap-2 rounded-[14px] border-[1.5px] border-dashed px-4 text-center transition-colors ${
              dragActive
                ? "border-[var(--notme-accent)] bg-[var(--notme-accent-tint)]"
                : "border-[var(--notme-border-strong)] bg-[var(--notme-bg-subtle)]"
            }`}
          >
            <Upload className="h-8 w-8 text-[var(--notme-accent)]" aria-hidden="true" />
            <div className="text-sm font-medium text-[var(--notme-text-primary)]">
              Seret file ke sini
            </div>
            <div className="text-xs text-[var(--notme-text-muted)]">
              Mendukung .md dan .json backup Notme
            </div>
          </div>

          <div className="mt-4">
            <NotmeFilePicker
              accept=".md,.markdown,.json,.txt"
              multiple
              onFilesSelected={(files) => void processImportedFiles(files)}
            >
              {(openPicker) => (
                <NotmeButton
                  data-testid="import-choose-file-btn"
                  variant="secondary"
                  disabled={busy}
                  leftIcon={<FileUp className="h-4 w-4" aria-hidden="true" />}
                  onClick={openPicker}
                >
                  Pilih file
                </NotmeButton>
              )}
            </NotmeFilePicker>
          </div>
        </div>
      </div>
    </NotmeModal>
  );
}
