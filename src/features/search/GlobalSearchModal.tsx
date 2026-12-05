import { Fragment, useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileText, Search } from "lucide-react";
import {
  NotmeBadge,
  NotmeButton,
  NotmeInput,
  NotmeModal,
  NotmeScrollArea,
} from "@/components/ui";
import { tauriApi } from "@/lib/tauri-api";
import { useCommandStore, useWorkspaceStore } from "@/stores";

function renderHighlightedSnippet(snippet: string) {
  const parts = snippet.split(/(<mark>.*?<\/mark>)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("<mark>") && part.endsWith("</mark>")) {
      const inner = part.slice(6, -7);
      return (
        <mark
          key={idx}
          className="rounded bg-[var(--notme-accent-soft)] px-0.5 text-[var(--notme-accent-text)]"
        >
          {inner}
        </mark>
      );
    }
    return <Fragment key={idx}>{part}</Fragment>;
  });
}

export function GlobalSearchModal() {
  const { globalSearchOpen, setGlobalSearchOpen, toggleGlobalSearch } = useCommandStore();
  const { activeWorkspaceId, openPageInTab } = useWorkspaceStore();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // [OPTIMASI-#10] Debounce pencarian 120ms agar kueri FTS5 tidak membanjiri IPC saat mengetik
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 120);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        toggleGlobalSearch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleGlobalSearch]);

  const { data: hits = [], isFetching } = useQuery({
    queryKey: ["global-fts-search", activeWorkspaceId, debouncedQuery],
    queryFn: () =>
      activeWorkspaceId && debouncedQuery
        ? tauriApi.searchWorkspace(activeWorkspaceId, debouncedQuery, 25)
        : Promise.resolve([]),
    enabled: globalSearchOpen && Boolean(activeWorkspaceId) && debouncedQuery.length > 0,
  });

  return (
    <NotmeModal
      open={globalSearchOpen}
      onOpenChange={(open) => {
        setGlobalSearchOpen(open);
        if (!open) setQuery("");
      }}
      maxWidthClassName="max-w-[660px]"
      contentClassName="p-4"
      title="Pencarian Instan FTS5"
      description="Pencarian teks penuh lintas semua halaman, blok, dan catatan."
    >
      <div data-testid="global-fts-search" className="flex flex-col gap-3">
        <NotmeInput
          data-testid="global-fts-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari kata kunci di seluruh workspace..."
          leftIcon={<Search className="h-4 w-4" aria-hidden="true" />}
          rightSlot={<NotmeBadge variant="mono">FTS5</NotmeBadge>}
          autoFocus
        />

        <NotmeScrollArea className="max-h-[340px]">
          {query.trim().length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--notme-text-muted)]">
              Mulai ketik untuk mencari instan di SQLite FTS5.
            </div>
          ) : isFetching && hits.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--notme-text-muted)]">
              Mencari...
            </div>
          ) : hits.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--notme-text-muted)]">
              Tidak ditemukan hasil untuk "{query}".
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {hits.map((hit) => (
                <NotmeButton
                  key={`${hit.entityType}-${hit.entityId}`}
                  data-testid="global-fts-hit"
                  variant="secondary"
                  className="h-auto w-full flex-col items-start justify-start gap-1 rounded-[10px] p-3 text-left"
                  onClick={() => {
                    openPageInTab(hit.pageId, hit.title);
                    setGlobalSearchOpen(false);
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-semibold text-[var(--notme-text-primary)]">
                      <FileText className="h-4 w-4 text-[var(--notme-accent)]" aria-hidden="true" />
                      {hit.title}
                    </span>
                    <NotmeBadge variant="accent">{hit.entityType}</NotmeBadge>
                  </div>
                  {hit.snippet && (
                    <div className="line-clamp-2 pl-6 text-xs font-normal text-[var(--notme-text-muted)]">
                      {renderHighlightedSnippet(hit.snippet)}
                    </div>
                  )}
                </NotmeButton>
              ))}
            </div>
          )}
        </NotmeScrollArea>
      </div>
    </NotmeModal>
  );
}
