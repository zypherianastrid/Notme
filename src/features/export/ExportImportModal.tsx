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
  parseJsonBackupBundle,
  parseMarkdownImport,
  printHtmlAsPdf,
  saveTextExport,
  stripAttachmentsFromDocJson,
  workspaceToJsonBackup,
  type ImportedWorkspaceBundle,
} from "@/lib/export-import";
import { tauriApi, toPageSummary, type DatabaseRow, type Snapshot } from "@/lib/tauri-api";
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
        const [databases, tags, links, canvasJson, syncedBlocksJson] = await Promise.all([
          tauriApi.listDatabases(activeWorkspaceId),
          tauriApi.listTags(activeWorkspaceId),
          tauriApi.listWorkspaceLinks(activeWorkspaceId),
          tauriApi.getKv(activeWorkspaceId, "canvas_state"),
          tauriApi.getKv(activeWorkspaceId, "synced_blocks"),
        ]);
        const rowGroups = await Promise.all(
          databases.map((db) => tauriApi.listDatabaseRows(db.id))
        );
        const databaseRows: DatabaseRow[] = rowGroups.flat();
        const pageTags = await Promise.all(
          fullPages.map(async (p) => {
            const pts = await tauriApi.listPageTags(p.id);
            return { pageId: p.id, tagNames: pts.map((t) => t.name) };
          })
        );
        let snapshots: Snapshot[] = [];
        if (includeHistory) {
          const snapGroups = await Promise.all(
            fullPages.map((p) => tauriApi.listSnapshots(p.id))
          );
          snapshots = snapGroups.flat();
        }
        const exportPages = includeAttachments
          ? fullPages
          : fullPages.map((p) => ({
              ...p,
              contentJson: stripAttachmentsFromDocJson(p.contentJson),
            }));
        const jsonContent = workspaceToJsonBackup({
          workspace,
          pages: exportPages,
          databases,
          databaseRows,
          tags,
          pageTags,
          links,
          snapshots,
          includeHistory,
          canvasJson,
          syncedBlocksJson,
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
          includeAttachments,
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

      const htmlDoc = pageToHtml(activePage, {
        subPages,
        includeSubPages,
        includeAttachments,
      });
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
        const bundle: ImportedWorkspaceBundle = isJson
          ? parseJsonBackupBundle(text)
          : {
              pages: [parseMarkdownImport(file.name, text)],
              databases: [],
              databaseRows: [],
              tags: [],
              pageTags: [],
              links: [],
              canvasJson: null,
              syncedBlocksJson: null,
            };

        const pageIdMap = new Map<string, string>();
        const createdPairs: { item: (typeof bundle.pages)[number]; newId: string }[] = [];

        for (const item of bundle.pages) {
          const created = await tauriApi.createPage({
            workspaceId: activeWorkspaceId,
            title: item.title,
            icon: item.icon,
            kind: item.kind ?? "doc",
            contentJson: item.contentJson,
            plainText: item.plainText,
          });
          if (item.oldId) pageIdMap.set(item.oldId, created.id);
          createdPairs.push({ item, newId: created.id });
          upsertPageSummary(toPageSummary(created));
          lastCreated = { id: created.id, title: created.title };
          importedCount += 1;
        }

        // Restore hierarchy, favorites, cover URLs, and wikiLink ID remapping
        for (const { item, newId } of createdPairs) {
          if (item.parentId && pageIdMap.has(item.parentId)) {
            await tauriApi.movePage(newId, pageIdMap.get(item.parentId)!, item.sortOrder ?? 0);
          }
          let remappedJson = item.contentJson;
          if (pageIdMap.size > 0 && remappedJson.includes("wikiLink")) {
            for (const [oldPid, newPid] of pageIdMap.entries()) {
              remappedJson = remappedJson.split(`"pageId":"${oldPid}"`).join(`"pageId":"${newPid}"`);
            }
          }
          if (item.isFavorite || item.coverUrl || remappedJson !== item.contentJson) {
            const updated = await tauriApi.updatePage({
              id: newId,
              isFavorite: item.isFavorite,
              coverUrl: item.coverUrl ?? undefined,
              contentJson: remappedJson !== item.contentJson ? remappedJson : undefined,
            });
            upsertPageSummary(toPageSummary(updated));
          }
        }

        // Restore relational databases & rows
        const dbIdMap = new Map<string, string>();
        for (const db of bundle.databases) {
          const createdDb = await tauriApi.createDatabase({
            workspaceId: activeWorkspaceId,
            pageId: db.pageId ? pageIdMap.get(db.pageId) ?? null : null,
            title: db.title,
            schemaJson: db.schemaJson,
            viewsJson: db.viewsJson,
          });
          dbIdMap.set(db.oldId, createdDb.id);
        }
        for (const row of bundle.databaseRows) {
          const targetDbId = dbIdMap.get(row.databaseId);
          if (!targetDbId) continue;
          await tauriApi.upsertDatabaseRow({
            databaseId: targetDbId,
            pageId: row.pageId ? pageIdMap.get(row.pageId) ?? null : null,
            propertiesJson: row.propertiesJson,
            sortOrder: row.sortOrder,
          });
        }

        // Restore tags & page-tag assignments
        const tagIdByName = new Map<string, string>();
        for (const t of bundle.tags) {
          const createdTag = await tauriApi.createTag({
            workspaceId: activeWorkspaceId,
            name: t.name,
            color: t.color,
          });
          tagIdByName.set(createdTag.name, createdTag.id);
        }
        for (const pt of bundle.pageTags) {
          const newPid = pageIdMap.get(pt.pageId);
          if (!newPid) continue;
          for (const tagName of pt.tagNames) {
            const tagId = tagIdByName.get(tagName);
            if (tagId) await tauriApi.assignPageTag(newPid, tagId);
          }
        }

        // Restore wiki links
        const linksBySource = new Map<string, { targetPageId: string; linkText: string }[]>();
        for (const l of bundle.links) {
          const src = pageIdMap.get(l.sourcePageId);
          const tgt = pageIdMap.get(l.targetPageId);
          if (!src || !tgt || src === tgt) continue;
          const listForSrc = linksBySource.get(src) ?? [];
          listForSrc.push({ targetPageId: tgt, linkText: l.linkText });
          linksBySource.set(src, listForSrc);
        }
        for (const [src, targets] of linksBySource.entries()) {
          await tauriApi.syncPageLinks(activeWorkspaceId, src, targets);
        }

        if (bundle.canvasJson) {
          await tauriApi.setKv(activeWorkspaceId, "canvas_state", bundle.canvasJson);
          try {
            localStorage.setItem(`notme_edgeless_canvas_v2:${activeWorkspaceId}`, bundle.canvasJson);
          } catch {
            // ignore
          }
        }
        if (bundle.syncedBlocksJson) {
          await tauriApi.setKv(activeWorkspaceId, "synced_blocks", bundle.syncedBlocksJson);
          try {
            localStorage.setItem(`notme_synced_blocks_v1:${activeWorkspaceId}`, bundle.syncedBlocksJson);
          } catch {
            // ignore
          }
        }
      }

      await queryClient.invalidateQueries({ queryKey: ["pages", activeWorkspaceId] });
      await queryClient.invalidateQueries({ queryKey: ["workspace-links", activeWorkspaceId] });
      await queryClient.invalidateQueries({ queryKey: ["workspace-tags", activeWorkspaceId] });
      await queryClient.invalidateQueries({ queryKey: ["page-database"] });
      await queryClient.invalidateQueries({ queryKey: ["database-rows"] });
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
